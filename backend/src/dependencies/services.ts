import { googleOauth2Client } from '@/infrastructure/google/oauth.client.js';
import { emailSyncQueue } from '@/infrastructure/queue/queues/email-sync.queue.js';
import { emailTriageQueue } from '@/infrastructure/queue/queues/email-triage.queue.js';
import { TokenEncryptionService } from '@/infrastructure/security/token-encryption.service.js';
import { AgentOrchestrator } from '@/modules/agents/agent.orchestrator.js';
import { FollowUpAgent } from '@/modules/agents/follow-ups/follow-up.agent.js';
import { FollowUpService } from '@/modules/agents/follow-ups/follow-up.service.js';
import { AuthService } from '@/modules/auth/auth.service.js';
import { EmailReplyService } from '@/modules/emails/email-reply/email-reply.service.js';
import { EmailService } from '@/modules/emails/email.service.js';
import { GmailService } from '@/modules/integrations/gmail/gmail.service.js';
import { GmailMailboxService } from '@/modules/integrations/gmail/mailbox/gmail.mailbox.service.js';
import { GmailOauthStateService } from '@/modules/integrations/gmail/oauth/gmail.oauth-state.service.js';
import { GmailOauthService } from '@/modules/integrations/gmail/oauth/gmail.oauth.service.js';
import { LLMService } from '@/modules/llm/llm.service.js';
import { TriageService } from '@/modules/triage/triage.service.js';
import { UserService } from '@/modules/users/user.service.js';
import { geminiClient, gmailClient } from './clients.js';
import { gmailParser } from './parsers.js';
import {
  emailReplyRepository,
  emailRepository,
  followUpRepository,
  gmailRepository,
  llmRepository,
  triageRepository,
  userRepository,
} from './repositories.js';

export const userService = new UserService(userRepository);

export const authService = new AuthService(userService);

export const tokenEncryptionService = new TokenEncryptionService();

export const followUpService = new FollowUpService(followUpRepository);

export const emailService = new EmailService(emailRepository, followUpService);

export const gmailOauthStateService = new GmailOauthStateService();
export const gmailOauthService = new GmailOauthService(googleOauth2Client);
export const gmailService = new GmailService(
  gmailOauthService,
  gmailOauthStateService,
  gmailRepository,
  tokenEncryptionService,
  gmailClient,

  gmailParser,
  emailService,

  emailSyncQueue,
  emailTriageQueue,
  followUpService,
);

export const gmailMailbox = new GmailMailboxService(
  emailService,
  gmailRepository,
  gmailService,
  gmailClient,
);

export const llmService = new LLMService(geminiClient, llmRepository);

export const triageService = new TriageService(triageRepository, emailService, llmService);

export const emailReplyService = new EmailReplyService(
  emailService,
  gmailMailbox,
  emailReplyRepository,
);

export const followUpAgent = new FollowUpAgent(followUpService, gmailMailbox, llmService);

export const agentOrchestrator = new AgentOrchestrator(followUpAgent);
