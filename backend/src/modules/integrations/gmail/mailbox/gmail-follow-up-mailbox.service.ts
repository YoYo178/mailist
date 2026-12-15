import type {
  IFollowUpMailbox,
  IFollowUpMessage,
} from '@/modules/agents/follow-ups/follow-up.types.js';
import type { IEmail } from '@/modules/emails/email.model.js';
import type { EmailService } from '@/modules/emails/email.service.js';
import type { GmailRepository } from '../gmail.repository.js';

function toFollowUpMessage(email: IEmail): IFollowUpMessage {
  return {
    _id: email._id,
    userId: email.userId,
    connectedAccountId: email.connectedAccountId,
    threadId: email.threadId,
    date: email.date,
    textBody: email.textBody,
    snippet: email.snippet,
    sentByOwner: email.labelIds.includes('SENT'),
  };
}

export class GmailFollowUpMailboxService implements IFollowUpMailbox {
  constructor(
    private emailService: EmailService,
    private gmailRepository: GmailRepository,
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
}
