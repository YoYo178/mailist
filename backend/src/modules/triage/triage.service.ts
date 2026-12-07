import type { EmailService } from '@/modules/emails/email.service.js';
import type { LLMService } from '@/modules/llm/llm.service.js';
import { TRIAGE_SYSTEM_PROMPT } from '@prompts/triage.prompts.js';
import { ActionItemNotFoundError, TriageNotFoundError } from './triage.errors.js';
import type { TriageRepository } from './triage.repository.js';
import { triageOutputSchema } from './triage.schema.js';
import type { ITriageActionItem, TActionItemStatus } from './triage.types.js';

export class TriageService {
  constructor(
    private triageRepository: TriageRepository,
    private emailService: EmailService,

    private llmService: LLMService,
  ) {}

  async processEmail(emailId: string, userId: string): Promise<void> {
    const email = await this.emailService.getByIdAndUserId(emailId, userId);

    if (!email) throw new Error(`Email ${emailId} not found for user ${userId}`);

    await this.triageRepository.create(email.userId, email._id);

    const triage = await this.triageRepository.claimForProcessing(emailId);

    if (!triage) return;

    try {
      const threadMessages = await this.emailService.getByThreadId(userId, email.threadId);

      const currentMessageIndex = threadMessages.findIndex(
        (message) => message._id.toString() === email._id.toString(),
      );

      const conversationHistory =
        currentMessageIndex > 0
          ? threadMessages
              .slice(0, currentMessageIndex)
              .slice(-10)
              .map((message) => ({
                from: message.from,
                date: message.date,
                body: (message.textBody || message.snippet || '').slice(0, 2000),
              }))
          : [];

      const result = await this.llmService.generate({
        systemInstruction: TRIAGE_SYSTEM_PROMPT,
        prompt: JSON.stringify({
          from: email.from,
          to: email.to,
          subject: email.subject,
          date: email.date,
          body: email.textBody || email.snippet,
          conversationHistory,
        }),
        responseSchema: triageOutputSchema,
      });

      const actionItems = result.actionItems.map((item) => {
        const existingItem = triage.actionItems.find(
          (existing) =>
            existing.description.trim().toLowerCase() === item.description.trim().toLowerCase(),
        );

        return {
          id: existingItem?.id ?? crypto.randomUUID(),
          description: item.description,
          deadline: item.deadline ? new Date(item.deadline) : null,
          status: existingItem?.status ?? 'pending',
        };
      });

      await this.triageRepository.updateResult(emailId, {
        ...result,
        actionItems,
      });
    } catch (error) {
      await this.triageRepository.updateStatus(
        emailId,
        'failed',
        error instanceof Error
          ? error.message
          : 'An error occured while performing triage for email',
      );

      throw error;
    }
  }

  async updateActionItemStatus(
    emailId: string,
    userId: string,
    actionItemId: string,
    status: TActionItemStatus,
  ): Promise<ITriageActionItem> {
    const updatedTriage = await this.triageRepository.updateActionItemStatus(
      emailId,
      userId,
      actionItemId,
      status,
    );

    if (!updatedTriage) throw ActionItemNotFoundError();

    const updatedItem = updatedTriage.actionItems.find((item) => item.id === actionItemId);

    if (!updatedItem) throw ActionItemNotFoundError();

    return updatedItem;
  }

  async updateSuggestedReply(
    emailId: string,
    userId: string,
    suggestedReply: string | null,
  ): Promise<string | null> {
    const updatedTriage = await this.triageRepository.updateSuggestedReply(
      emailId,
      userId,
      suggestedReply,
    );

    if (!updatedTriage) throw TriageNotFoundError();

    return updatedTriage.suggestedReply;
  }
}
