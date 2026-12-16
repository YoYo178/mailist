import type { GmailClient } from '@/infrastructure/google/gmail.client.js';
import type { TokenEncryptionService } from '@/infrastructure/security/token-encryption.service.js';
import { isInvalidGrantError } from '@/lib/gmail.lib.js';
import type { FollowUpService } from '@/modules/agents/follow-ups/follow-up.service.js';
import type { EmailService } from '@/modules/emails/email.service.js';
import type { EmailTriageJobData, EmailTriageJobResult } from '@/modules/triage/triage.types.js';
import type { Queue } from 'bullmq';
import type { gmail_v1 } from 'googleapis';
import mongoose from 'mongoose';
import {
  GmailAccountNotFoundError,
  GmailReauthorizationRequiredError,
  GmailTokenRefreshFailedError,
  GoogleAuthDeniedError,
  InvalidGoogleAccountError,
  InvalidOrExpiredState,
} from './gmail.errors.js';
import type { IConnectedAccount } from './gmail.model.js';
import type { GmailRepository } from './gmail.repository.js';
import type { GmailSyncJobData, GmailSyncJobResult, IAccountStatus } from './gmail.types.js';
import type { GmailOauthStateService } from './oauth/gmail.oauth-state.service.js';
import type { GmailOauthService } from './oauth/gmail.oauth.service.js';
import type { GmailParser } from './sync/gmail.parser.js';

export class GmailService {
  constructor(
    private gmailOAuthService: GmailOauthService,
    private gmailOauthStateService: GmailOauthStateService,
    private gmailRepository: GmailRepository,
    private tokenEncryptionService: TokenEncryptionService,
    private gmailClient: GmailClient,
    private gmailParser: GmailParser,
    private emailService: EmailService,

    private emailSyncQueue: Queue<GmailSyncJobData, GmailSyncJobResult>,
    private emailTriageQueue: Queue<EmailTriageJobData, EmailTriageJobResult>,
    private followUpService: FollowUpService,
  ) {}

  async getAuthorizationUrl(userId: string, sessionId: string, allowSend = false): Promise<string> {
    const account = allowSend ? await this.gmailRepository.findByUserId(userId) : null;
    if (allowSend && !account) throw GmailAccountNotFoundError();
    const state = await this.gmailOauthStateService.create(userId, sessionId, account?.email);

    return this.gmailOAuthService.getAuthorizationUrl(state, allowSend);
  }

  async handleAuthorizationDenial(state: string, sessionId: string): Promise<never> {
    const oauthState = await this.gmailOauthStateService.consume(state);

    if (!oauthState || oauthState.sessionId !== sessionId) {
      throw InvalidOrExpiredState();
    }

    throw GoogleAuthDeniedError();
  }

  async connectAccount(code: string, state: string, sessionId: string) {
    const oauthState = await this.gmailOauthStateService.consume(state);

    if (!oauthState || oauthState.sessionId !== sessionId) throw InvalidOrExpiredState();

    const tokens = await this.gmailOAuthService.exchangeCode(code);

    if (!tokens.access_token || !tokens.id_token) throw InvalidGoogleAccountError();

    const identity = await this.gmailOAuthService.getAccountIdentity(tokens.id_token);
    if (oauthState.upgradeEmail) {
      const account = await this.gmailRepository.findByUserId(oauthState.userId);
      if (
        identity.email !== oauthState.upgradeEmail ||
        account?.email !== oauthState.upgradeEmail
      ) {
        throw InvalidGoogleAccountError(
          'Grant send permission using the Gmail account already connected.',
        );
      }
    }

    await this.gmailRepository.upsert({
      userId: new mongoose.Types.ObjectId(oauthState.userId),
      provider: 'google',
      providerAccountId: identity.providerAccountId,
      email: identity.email,
      accessToken: this.tokenEncryptionService.encrypt(tokens.access_token),
      ...(tokens.refresh_token && {
        refreshToken: this.tokenEncryptionService.encrypt(tokens.refresh_token),
      }),
      ...(tokens.expiry_date && {
        expiresAt: new Date(tokens.expiry_date),
      }),
      scopes: tokens.scope?.split(' ') ?? [],
    });

    await this.enqueueSync(oauthState.userId);
  }

  async refreshAccessToken(account: IConnectedAccount): Promise<string> {
    if (!account.refreshToken) throw GmailReauthorizationRequiredError();

    const refreshToken = this.tokenEncryptionService.decrypt(account.refreshToken);

    const tokens = await this.gmailOAuthService
      .refreshAccessToken(refreshToken)
      .catch((error: unknown) => {
        if (isInvalidGrantError(error)) {
          throw GmailReauthorizationRequiredError();
        }

        throw GmailTokenRefreshFailedError();
      });

    if (!tokens.access_token) throw GmailTokenRefreshFailedError();

    const accessToken = this.tokenEncryptionService.encrypt(tokens.access_token);

    await this.gmailRepository.updateTokens(account._id.toString(), {
      accessToken,
      ...(tokens.expiry_date && {
        expiresAt: new Date(tokens.expiry_date),
      }),
    });

    return tokens.access_token;
  }

  async getValidAccessToken(accountId: string): Promise<string> {
    const account = await this.gmailRepository.findByIdWithTokens(accountId);

    if (!account) throw GmailAccountNotFoundError();

    const expiresAt = account.expiresAt?.getTime();

    if (expiresAt && expiresAt > Date.now() + 60 * 1000) {
      return this.tokenEncryptionService.decrypt(account.accessToken);
    }

    return this.refreshAccessToken(account);
  }

  async getProfile(userId: string) {
    const account = await this.gmailRepository.findByUserIdWithTokens(userId);

    if (!account) throw GmailAccountNotFoundError();

    const accessToken = await this.getValidAccessToken(account._id.toString());

    return this.gmailClient.getProfile(accessToken);
  }

  private async persistAndEnqueueTriage(
    messages: gmail_v1.Schema$Message[],
    account: IConnectedAccount,
    userId: string,
  ): Promise<void> {
    const accountId = account._id.toString();

    const parsedMessages = messages.map((message) => ({
      ...this.gmailParser.parse(message),
      userId: account.userId,
      connectedAccountId: account._id,
    }));

    // Don't persist messages if the account was disconnected during retrieval.
    if (!(await this.gmailRepository.existsById(accountId))) return;

    const savedEmails = await this.emailService.saveMany(parsedMessages);

    // Clean up if disconnection happened while persistence was in progress.
    if (!(await this.gmailRepository.existsById(accountId))) {
      await this.emailService.deleteByConnectedAccountId(accountId);
      return;
    }

    if (!savedEmails.length) return;

    await this.emailTriageQueue.addBulk(
      savedEmails.map((email) => ({
        name: 'triage-email',
        data: {
          emailId: email._id.toString(),
          userId,
        },
        opts: {
          jobId: `triage-${email._id.toString()}`,
        },
      })),
    );
  }

  async syncMessages(userId: string, expectedAccountId?: string) {
    const account = await this.gmailRepository.findByUserIdWithTokens(userId);

    if (!account) throw GmailAccountNotFoundError();

    const accountId = account._id.toString();
    if (expectedAccountId && accountId !== expectedAccountId) throw GmailAccountNotFoundError();

    const updatedAccount = await this.gmailRepository.updateSyncStatus(accountId, {
      status: 'syncing',
      syncError: null,
    });

    if (!updatedAccount) return;

    try {
      const accessToken = await this.getValidAccessToken(accountId);

      // Overlap syncs so messages arriving as Gmail builds the result set can be picked up next time.
      const query = account.lastSyncedAt
        ? `after:${Math.floor(account.lastSyncedAt.getTime() / 1000) - 300}`
        : undefined;
      let pageToken = query ? null : (account.syncPageToken ?? null);
      const syncStartedAt = pageToken ? account.createdAt : new Date();

      do {
        const response = await this.gmailClient.listMessages(accessToken, {
          maxResults: 100,
          ...(pageToken && { pageToken }),
          ...(query && { query }),
        });

        const threadIds = new Set(
          (response.messages ?? [])
            .map((message) => message.threadId)
            .filter((id): id is string => Boolean(id)),
        );
        for (const threadId of threadIds) {
          const thread = await this.gmailClient.getThread(accessToken, threadId);
          await this.persistAndEnqueueTriage(thread.messages ?? [], account, userId);
        }

        const nextPageToken = response.nextPageToken ?? null;

        if (nextPageToken && !query) {
          const checkpoint = await this.gmailRepository.updateSyncStatus(accountId, {
            status: 'syncing',
            syncPageToken: nextPageToken,
          });

          if (!checkpoint) return;
        }

        pageToken = nextPageToken ?? null;
      } while (pageToken);

      await this.gmailRepository.updateSyncStatus(accountId, {
        status: 'completed',
        lastSyncedAt: syncStartedAt,
        syncError: null,
        syncPageToken: null,
      });
    } catch (error) {
      try {
        if (await this.gmailRepository.existsById(accountId)) {
          const errorMessage =
            error instanceof Error ? error.message.slice(0, 500) : 'Unknown synchronization error';

          await this.gmailRepository.updateSyncStatus(accountId, {
            status: 'failed',
            syncError: errorMessage,
          });
        }
      } catch (statusError) {
        console.error('[Gmail] Failed to update sync failure status:', statusError);
      }

      // Throw error for BullMQ to handle
      throw error;
    }
  }

  async syncThread(userId: string, threadId: string): Promise<void> {
    const account = await this.gmailRepository.findByUserIdWithTokens(userId);

    if (!account) throw GmailAccountNotFoundError();

    const accessToken = await this.getValidAccessToken(account._id.toString());

    const thread = await this.gmailClient.getThread(accessToken, threadId);

    if (!thread.messages?.length) return;

    await this.persistAndEnqueueTriage(thread.messages, account, userId);
  }

  async enqueueSync(userId: string) {
    const account = await this.gmailRepository.findByUserId(userId);
    if (!account) throw GmailAccountNotFoundError();

    const accountId = account._id.toString();
    await this.emailSyncQueue.add(
      'sync-gmail',
      { userId, accountId },
      { deduplication: { id: accountId } },
    );
  }

  async disconnectAccount(userId: string): Promise<void> {
    try {
      await this.removePendingSyncJobs(userId);
    } catch (error) {
      console.error('[Gmail] Failed to inspect pending sync jobs:', error);
    }

    const account = await this.gmailRepository.findByUserIdWithTokens(userId);

    if (!account) throw GmailAccountNotFoundError();

    const accountId = account._id.toString();

    const encryptedToken = account.refreshToken ?? account.accessToken;

    try {
      const token = this.tokenEncryptionService.decrypt(encryptedToken);
      await this.gmailOAuthService.revokeToken(token);
    } catch (error) {
      console.log('[Gmail] Failed to revoke Google authorization:', error);
    }

    await this.emailService.deleteByConnectedAccountId(accountId);

    await this.gmailRepository.deleteByUserId(userId);
    await this.followUpService.deleteForAccount(accountId);
  }

  async removePendingSyncJobs(userId: string): Promise<void> {
    const jobs = await this.emailSyncQueue.getJobs(['waiting', 'delayed', 'prioritized']);

    const userJobs = jobs.filter((job) => job.data.userId === userId);

    const results = await Promise.allSettled(userJobs.map((job) => job.remove()));

    for (const result of results) {
      if (result.status === 'rejected') {
        console.error('[Gmail] Failed to remove a pending sync job');
      }
    }
  }

  async getStatus(userId: string): Promise<IAccountStatus> {
    const account = await this.gmailRepository.findByUserId(userId);

    if (!account) {
      return {
        connected: false,
        email: null,
        syncStatus: null,
        lastSyncedAt: null,
        syncError: null,
      };
    }

    return {
      connected: true,
      email: account.email,
      syncStatus: account.syncStatus,
      lastSyncedAt: account.lastSyncedAt,
      syncError: account.syncError,
    };
  }
}
