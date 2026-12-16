import env from '@/env.js';
import { createHash, createHmac } from 'node:crypto';
import { EmailNotFoundError } from '../email.errors.js';
import type { EmailService } from '../email.service.js';
import { NoReplyError, ReplyChangedError } from './email-reply.errors.js';
import type { EmailReplyRepository } from './email-reply.repository.js';
import type { IReplyMailbox } from './email-reply.types.js';

export class EmailReplyService {
  constructor(
    private emailService: EmailService,
    private mailbox: IReplyMailbox,
    private emailReplyRepository: EmailReplyRepository,
  ) {}

  async preview(userId: string, emailId: string) {
    const reply = await this.prepare(userId, emailId);
    if (reply.status !== 'ready') return reply;

    const { from, to, subject, body, approval } = reply;
    return { status: 'ready' as const, from, to, subject, body, approval };
  }

  async send(userId: string, emailId: string, approval: string) {
    const reply = await this.prepare(userId, emailId);
    if (reply.status !== 'ready') return reply;
    if (reply.approval !== approval) throw ReplyChangedError();

    if (!(await this.emailReplyRepository.claim(reply.receiptId))) {
      return {
        status: (await this.emailReplyRepository.find(reply.receiptId))?.messageId
          ? ('sent' as const)
          : ('unconfirmed' as const),
      };
    }

    // A failed response can still mean delivery succeeded. Keep the claim in either case.
    try {
      const messageId = await reply.send();
      if (!messageId) return { status: 'unconfirmed' as const };

      await this.emailReplyRepository.markSent(reply.receiptId, messageId);
      return { status: 'sent' as const };
    } catch {
      return { status: 'unconfirmed' as const };
    }
  }

  private async prepare(userId: string, emailId: string) {
    const source = await this.emailService.getReplySource(emailId, userId);
    if (!source) throw EmailNotFoundError();

    const { accountId, messageId, threadId, body } = source;
    const account = await this.mailbox.getAccount(userId, accountId);
    if (!account) throw EmailNotFoundError();

    // Keep the same receipt when a user reconnects the mailbox.
    const receiptId = createHash('sha256')
      .update(JSON.stringify([userId, account.address.toLowerCase(), messageId]))
      .digest('hex');
    const receipt = await this.emailReplyRepository.find(receiptId);
    if (receipt)
      return { status: receipt?.messageId ? ('sent' as const) : ('unconfirmed' as const) };

    if (!account.canSend) return { status: 'needs_permission' as const };
    if (!body?.trim()) throw NoReplyError();

    const prepared = await account.prepareReply({ messageId, threadId, body });
    const { from, to, subject, contentHash } = prepared;
    const approval = createHmac('sha256', env.SESSION_SECRET)
      .update(
        JSON.stringify([receiptId, accountId, threadId, from, to, subject, body, contentHash]),
      )
      .digest('hex');

    return {
      status: 'ready' as const,
      from,
      to,
      subject,
      body,
      approval,
      receiptId,
      send: () => prepared.send(),
    };
  }
}
