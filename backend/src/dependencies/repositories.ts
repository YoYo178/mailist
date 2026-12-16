import { EmailRepository } from '@/modules/emails/email.repository.js';
import { EmailReplyRepository } from '@/modules/emails/email-reply/email-reply.repository.js';
import { FollowUpRepository } from '@/modules/agents/follow-ups/follow-up.repository.js';
import { GmailRepository } from '@/modules/integrations/gmail/gmail.repository.js';
import { LLMRepository } from '@/modules/llm/llm.repository.js';
import { TriageRepository } from '@/modules/triage/triage.repository.js';
import { UserRepository } from '@/modules/users/user.repository.js';

export const userRepository = new UserRepository();

export const gmailRepository = new GmailRepository();

export const emailRepository = new EmailRepository();
export const emailReplyRepository = new EmailReplyRepository();
export const followUpRepository = new FollowUpRepository();

export const triageRepository = new TriageRepository();

export const llmRepository = new LLMRepository();
