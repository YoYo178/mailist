import { MAX_ATTEMPTS } from '@/config/gmail.config.js';
import { getBackoffDelay, getRetryAfterMs, isRetryableError } from '@/lib/gmail.lib.js';
import { type gmail_v1, google } from 'googleapis';
import { createGoogleOauth2Client } from './oauth.client.js';

export class GmailClient {
  private getClient(accessToken: string) {
    const auth = createGoogleOauth2Client();
    auth.setCredentials({ access_token: accessToken });

    return google.gmail({
      version: 'v1',
      auth,
    });
  }

  private async withRetry<T>(operation: () => Promise<T>, operationName: string): Promise<T> {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        return await operation();
      } catch (error: unknown) {
        if (attempt === MAX_ATTEMPTS || !isRetryableError(error)) {
          throw error;
        }

        const delay = getRetryAfterMs(error) ?? getBackoffDelay(attempt);

        console.warn(
          `[Gmail] ${operationName} failed. Retrying (${attempt}/${MAX_ATTEMPTS - 1}) in ${delay}ms.`,
        );

        await new Promise<void>((resolve) => setTimeout(resolve, delay));
      }
    }

    throw new Error('Unreachable retry state');
  }

  async getProfile(accessToken: string): Promise<gmail_v1.Schema$Profile> {
    const gmail = this.getClient(accessToken);

    const { data } = await this.withRetry(
      () =>
        gmail.users.getProfile({
          userId: 'me',
        }),
      'getProfile',
    );

    return data;
  }

  async listMessages(
    accessToken: string,
    options?: {
      maxResults?: number;
      pageToken?: string;
      query?: string;
    },
  ): Promise<gmail_v1.Schema$ListMessagesResponse> {
    const gmail = this.getClient(accessToken);

    const { data } = await this.withRetry(
      () =>
        gmail.users.messages.list({
          userId: 'me',
          maxResults: options?.maxResults ?? 50,
          pageToken: options?.pageToken ?? '',
          q: options?.query ?? '',
        }),
      'listMessages',
    );

    return data;
  }

  async getMessages(accessToken: string, messageIds: string[]): Promise<gmail_v1.Schema$Message[]> {
    const gmail = this.getClient(accessToken);

    const CONCURRENCY = 5;
    const messages: gmail_v1.Schema$Message[] = [];

    for (let i = 0; i < messageIds.length; i += CONCURRENCY) {
      const batch = messageIds.slice(i, i + CONCURRENCY);

      const batchMessages = await Promise.all(
        batch.map(async (id) => {
          const { data } = await this.withRetry(
            () =>
              gmail.users.messages.get({
                userId: 'me',
                format: 'full',
                id,
              }),
            `getMessage:${id}`,
          );

          return data;
        }),
      );

      messages.push(...batchMessages);
    }

    return messages;
  }

  async getThread(accessToken: string, threadId: string): Promise<gmail_v1.Schema$Thread> {
    const gmail = this.getClient(accessToken);

    const { data } = await this.withRetry(
      () =>
        gmail.users.threads.get({
          userId: 'me',
          id: threadId,
          format: 'full',
        }),
      'getThread',
    );

    return data;
  }

  async getReplyMetadata(accessToken: string, messageId: string) {
    const gmail = this.getClient(accessToken);
    const { data } = await this.withRetry(
      () =>
        gmail.users.messages.get({
          userId: 'me',
          id: messageId,
          format: 'metadata',
          metadataHeaders: ['From', 'Reply-To', 'Subject', 'Message-ID', 'References'],
        }),
      'getReplyMetadata',
    );
    return data;
  }

  async sendReply(accessToken: string, threadId: string, raw: string) {
    const gmail = this.getClient(accessToken);
    const { data } = await gmail.users.messages.send(
      { userId: 'me', requestBody: { threadId, raw } },
      { retry: false, timeout: 20_000 },
    );
    return data;
  }
}
