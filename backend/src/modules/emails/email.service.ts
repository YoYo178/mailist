import type { FollowUpService } from '@/modules/agents/follow-ups/follow-up.service.js';
import type { EmailRepository } from './email.repository.js';
import type {
  IEmail,
  IEmailListFilters,
  IEmailListResult,
  IEmailThreadDetails,
  IEmailWithTriage,
  TInputEmail,
} from './email.types.js';

export class EmailService {
  constructor(
    private emailRepository: EmailRepository,
    private followUpService: FollowUpService,
  ) {}

  async getByUserId(userId: string, page: number = 1, limit: number = 20): Promise<IEmail[]> {
    return this.emailRepository.findByUserId(userId, page, limit);
  }

  async getByThreadId(userId: string, threadId: string): Promise<IEmail[]> {
    return this.emailRepository.findByThreadId(userId, threadId);
  }

  async getByIdAndUserId(emailId: string, userId: string): Promise<IEmail | null> {
    return this.emailRepository.findByIdAndUserId(emailId, userId);
  }

  async saveMany(emails: TInputEmail[]): Promise<IEmail[]> {
    return this.emailRepository.upsertMany(emails);
  }

  async deleteByConnectedAccountId(connectedAccountId: string): Promise<void> {
    await this.emailRepository.deleteByConnectedAccountId(connectedAccountId);
  }

  async getInbox(
    userId: string,
    page: number = 1,
    limit: number = 20,
    filters: IEmailListFilters = {},
  ): Promise<IEmailListResult> {
    return this.emailRepository.findInbox(userId, page, limit, filters);
  }

  async getDetailsByIdAndUserId(emailId: string, userId: string): Promise<IEmailWithTriage | null> {
    return this.emailRepository.findDetailsByIdAndUserId(emailId, userId);
  }

  async getReplySource(emailId: string, userId: string) {
    const email = await this.getDetailsByIdAndUserId(emailId, userId);
    if (!email) return null;

    return {
      accountId: email.connectedAccountId.toString(),
      messageId: email.messageId,
      threadId: email.threadId,
      body: email.triage?.suggestedReply ?? null,
    };
  }

  async getThreadDetails(threadId: string, userId: string): Promise<IEmailThreadDetails | null> {
    const messages = await this.emailRepository.findThreadDetailsByIdAndUserId(threadId, userId);
    const firstEmail = messages[0];
    if (!firstEmail) return null;

    const followUp = await this.followUpService.getByThread({
      userId: firstEmail.userId,
      connectedAccountId: firstEmail.connectedAccountId,
      threadId,
    });

    return {
      threadId,
      messages,
      followUp: followUp && {
        description: followUp.description,
        commitment: followUp.commitment,
        completion: followUp.completion,
        remarks: followUp.remarks ?? null,
      },
    };
  }

  async updateReviewedStatus(
    emailId: string,
    userId: string,
    reviewed: boolean,
  ): Promise<IEmail | null> {
    return this.emailRepository.updateReviewedStatus(emailId, userId, reviewed);
  }
}
