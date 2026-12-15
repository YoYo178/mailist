import type { LLMService } from '@/modules/llm/llm.service.js';
import { FOLLOW_UP_SYSTEM_PROMPT } from '@prompts/follow-up.prompts.js';
import type { FollowUpRepository } from './follow-up.repository.js';
import { decisionSchema, type TDecision } from './follow-up.schema.js';
import type {
  IFollowUp,
  IFollowUpKey,
  IFollowUpMailbox,
  IFollowUpMessage,
  TRecentMessage,
} from './follow-up.types.js';
import { extractMessageBody, findLaterEvidence, findQuotedMessage } from './follow-up.utils.js';

export class FollowUpService {
  constructor(
    private followUpRepository: FollowUpRepository,
    private mailbox: IFollowUpMailbox,
    private llmService: LLMService,
  ) {}

  async processEmail(emailId: string, userId: string) {
    const context = await this.loadContext(emailId, userId);
    if (!context) return;

    const { key, existing, thread } = context;
    const recent = thread.slice(-12).map((email) => ({ email, body: extractMessageBody(email) }));
    if (!existing && !recent.some(({ email, body }) => email.sentByOwner && body)) return;

    const decision = await this.analyzeThread(existing, recent);
    const followUp = existing ?? (await this.createFollowUp(key, decision.commitment, recent));
    if (followUp) await this.recordUpdates(key, followUp, decision, recent, thread);

    const accountId = key.connectedAccountId.toString();
    if (!(await this.mailbox.isConnected(accountId))) {
      await this.followUpRepository.deleteForAccount(accountId);
    }
  }

  private async loadContext(emailId: string, userId: string) {
    const email = await this.mailbox.getMessage(emailId, userId);
    if (!email?.date) return null;

    const accountId = email.connectedAccountId.toString();
    if (!(await this.mailbox.isConnected(accountId))) return null;

    const key = {
      userId: email.userId,
      connectedAccountId: email.connectedAccountId,
      threadId: email.threadId,
    };
    const existing = await this.followUpRepository.find(key);
    if (existing?.remarks) return null;

    const thread = (await this.mailbox.getThread(userId, email.threadId)).filter(
      (message) => message.date && message.connectedAccountId.toString() === accountId,
    );
    if (thread.at(-1)?._id.toString() !== emailId) return null;

    if (existing?.completion) {
      const completionId = existing.completion.emailId.toString();
      const completedEmail = thread.find((message) => message._id.toString() === completionId);
      if (!completedEmail?.date || email.date <= completedEmail.date) return null;
    }

    return { key, existing, thread };
  }

  private analyzeThread(existing: IFollowUp | null, recent: TRecentMessage[]) {
    return this.llmService.generate({
      systemInstruction: FOLLOW_UP_SYSTEM_PROMPT,
      prompt: JSON.stringify({
        trackedCommitment: existing
          ? { description: existing.description, quote: existing.commitment.quote }
          : null,
        recordedCompletion: existing?.completion ?? null,
        messages: recent.map(({ email, body }) => ({
          emailId: email._id.toString(),
          sentByOwner: email.sentByOwner,
          date: email.date,
          body,
        })),
      }),
      responseSchema: decisionSchema,
    });
  }

  private async createFollowUp(
    key: IFollowUpKey,
    commitment: TDecision['commitment'],
    recent: TRecentMessage[],
  ) {
    if (!commitment) return null;

    const source = findQuotedMessage(recent, commitment);
    if (!source?.sentByOwner) return null;

    const followUp = await this.followUpRepository.create(key, commitment.description, {
      emailId: source._id,
      quote: commitment.quote,
    });

    // The upsert can return a commitment saved by another worker.
    if (
      followUp?.commitment.emailId.toString() !== source._id.toString() ||
      followUp.commitment.quote !== commitment.quote
    )
      return null;

    return followUp;
  }

  private async recordUpdates(
    key: IFollowUpKey,
    followUp: IFollowUp,
    decision: TDecision,
    recent: TRecentMessage[],
    thread: IFollowUpMessage[],
  ) {
    let completion = followUp.completion;
    if (!completion) {
      completion = findLaterEvidence(decision.completion, followUp.commitment, recent, thread);
      if (!completion) return;
      await this.followUpRepository.close(key, followUp.commitment, completion);
    }

    const remarks = findLaterEvidence(decision.remarks, completion, recent, thread);
    if (remarks) await this.followUpRepository.addRemarks(key, completion.emailId, remarks);
  }
}
