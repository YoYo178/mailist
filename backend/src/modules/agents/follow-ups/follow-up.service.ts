import type { IEmail } from '@/modules/emails/email.model.js';
import type { EmailService } from '@/modules/emails/email.service.js';
import type { GmailRepository } from '@/modules/integrations/gmail/gmail.repository.js';
import type { LLMService } from '@/modules/llm/llm.service.js';
import { FOLLOW_UP_SYSTEM_PROMPT } from '@prompts/follow-up.prompts.js';
import type { FollowUpRepository } from './follow-up.repository.js';
import { decisionSchema } from './follow-up.schema.js';

function messageBody(message: IEmail) {
  const text = message.textBody || message.snippet || '';
  return (text.split(/^\s*(?:On .+wrote:|From: .+|[- ]*Forwarded message[- ]*)\s*$/im)[0] ?? '')
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith('>'))
    .join('\n')
    .slice(0, 3000);
}

export class FollowUpService {
  constructor(
    private repository: FollowUpRepository,
    private emails: EmailService,
    private gmail: GmailRepository,
    private llm: LLMService,
  ) {}

  async processEmail(emailId: string, userId: string) {
    const email = await this.emails.getByIdAndUserId(emailId, userId);
    if (!email?.date) return;

    const key = {
      userId: email.userId,
      connectedAccountId: email.connectedAccountId,
      threadId: email.threadId,
    };
    const existing = await this.repository.find(key);
    if (existing?.remarks) return;

    const accountId = email.connectedAccountId.toString();
    const thread = (await this.emails.getByThreadId(userId, email.threadId)).filter(
      (message) => message.date && message.connectedAccountId.toString() === accountId,
    );
    const latest = thread.at(-1);
    if (latest?._id.toString() !== emailId) return;

    if (existing?.completion) {
      const completionId = existing.completion.emailId.toString();
      const completedEmail = thread.find((message) => message._id.toString() === completionId);
      if (!completedEmail?.date || email.date <= completedEmail.date) return;
    }

    const recent = thread.slice(-12);
    const messages = recent.map((message) => ({
      emailId: message._id.toString(),
      sentByOwner: message.labelIds.includes('SENT'),
      date: message.date,
      body: messageBody(message),
    }));
    if (!existing && !messages.some((message) => message.sentByOwner && message.body)) return;

    const decision = await this.llm.generate({
      systemInstruction: FOLLOW_UP_SYSTEM_PROMPT,
      prompt: JSON.stringify({
        trackedCommitment: existing
          ? { description: existing.description, quote: existing.commitment.quote }
          : null,
        recordedCompletion: existing?.completion ?? null,
        messages,
      }),
      responseSchema: decisionSchema,
    });

    const commitment = decision.commitment;
    const sourceIndex = messages.findIndex(
      (message) =>
        commitment &&
        message.emailId === commitment.emailId &&
        message.sentByOwner &&
        message.body.includes(commitment.quote),
    );
    const sourceEmail = recent[sourceIndex];
    const completion = decision.completion;
    const resolution = messages.find(
      (message) =>
        completion &&
        message.emailId === completion.emailId &&
        message.body.includes(completion.quote),
    );
    if (!existing && (!commitment || !sourceEmail)) return;
    if (!(await this.gmail.existsById(accountId))) return;

    let followUp = existing;
    if (!followUp && commitment && sourceEmail) {
      followUp = await this.repository.createIfMissing(key, commitment.description, {
        emailId: sourceEmail._id,
        quote: commitment.quote,
      });
      // A concurrent worker may have created a different follow-up for this thread.
      if (
        followUp?.commitment.emailId.toString() !== sourceEmail._id.toString() ||
        followUp.commitment.quote !== commitment.quote
      )
        followUp = null;
    }

    let recordedCompletion = followUp?.completion;
    if (followUp && !recordedCompletion && completion && resolution) {
      const sourceId = followUp.commitment.emailId.toString();
      const committedEmail = thread.find((message) => message._id.toString() === sourceId);
      const resolvedEmail = thread.find((message) => message._id.toString() === resolution.emailId);
      if (committedEmail?.date && resolvedEmail?.date && resolvedEmail.date > committedEmail.date) {
        recordedCompletion = {
          emailId: resolvedEmail._id,
          quote: completion.quote,
        };
        await this.repository.close(key, followUp.commitment, recordedCompletion);
      }
    }

    const remarks = decision.remarks;
    if (recordedCompletion && remarks) {
      const completionId = recordedCompletion.emailId.toString();
      const completedEmail = thread.find((message) => message._id.toString() === completionId);
      const remarkIndex = messages.findIndex(
        (message) => message.emailId === remarks.emailId && message.body.includes(remarks.quote),
      );
      const remarkEmail = recent[remarkIndex];
      if (completedEmail?.date && remarkEmail?.date && remarkEmail.date > completedEmail.date) {
        await this.repository.addRemarks(key, recordedCompletion.emailId, {
          emailId: remarkEmail._id,
          quote: remarks.quote,
        });
      }
    }

    if (!(await this.gmail.existsById(accountId)))
      await this.repository.deleteForAccount(accountId);
  }
}
