import type { GmailClient } from '@/infrastructure/google/gmail.client.js';
import { buildGmailReply, toFollowUpMessage } from '@/lib/gmail.lib.js';
import type { IFollowUpMailbox } from '@/modules/agents/follow-ups/follow-up.types.js';
import type {
  IPreparedReply,
  IReplyMailbox,
  IReplyMessage,
  TReplyAccount,
} from '@/modules/emails/email-reply/email-reply.types.js';
import type { EmailService } from '@/modules/emails/email.service.js';
import { createHash } from 'node:crypto';
import { MessageNotInThreadError } from '../gmail.errors.js';
import type { GmailRepository } from '../gmail.repository.js';
import type { GmailService } from '../gmail.service.js';
import { GMAIL_SEND_SCOPE } from '../oauth/gmail.oauth.service.js';

export class GmailMailboxService implements IFollowUpMailbox, IReplyMailbox {
  constructor(
    private emailService: EmailService,
    private gmailRepository: GmailRepository,
    private gmailService: GmailService,
    private gmailClient: GmailClient,
  ) {}

  async getMessage(emailId: string, userId: string) {
    const email = await this.emailService.getByIdAndUserId(emailId, userId);
    return email ? toFollowUpMessage(email) : null;
  }

  async getThread(userId: string, threadId: string) {
    const emails = await this.emailService.getByThreadId(userId, threadId);
    return emails.map(toFollowUpMessage);
  }

  isConnected(accountId: string) {
    return this.gmailRepository.existsById(accountId);
  }

  async getAccount(userId: string, accountId: string): Promise<TReplyAccount | null> {
    const account = await this.gmailRepository.findReplyAccount(userId, accountId);
    if (!account) return null;

    const address = account.email;
    if (!account.scopes.includes(GMAIL_SEND_SCOPE)) return { address, canSend: false };

    return {
      address,
      canSend: true,
      prepareReply: (message) => this.prepareReply(accountId, address, message),
    };
  }

  private async prepareReply(
    accountId: string,
    address: string,
    { messageId, threadId, body }: IReplyMessage,
  ): Promise<IPreparedReply> {
    const accessToken = await this.gmailService.getValidAccessToken(accountId);
    const original = await this.gmailClient.getReplyMetadata(accessToken, messageId);
    if (original.threadId !== threadId || original.labelIds?.includes('SENT')) {
      throw MessageNotInThreadError();
    }

    const { from, to, subject, raw } = buildGmailReply(
      address,
      original.payload?.headers ?? [],
      body,
    );

    return {
      from,
      to,
      subject,
      contentHash: createHash('sha256').update(raw).digest('hex'),
      send: async () => {
        const sent = await this.gmailClient.sendReply(accessToken, threadId, raw);
        return sent.id ?? null;
      },
    };
  }
}
