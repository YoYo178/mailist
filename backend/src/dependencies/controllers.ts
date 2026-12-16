import { AuthController } from '@/modules/auth/auth.controller.js';
import { EmailReplyController } from '@/modules/emails/email-reply/email-reply.controller.js';
import { EmailController } from '@/modules/emails/email.controller.js';
import { GmailController } from '@/modules/integrations/gmail/gmail.controller.js';
import { IntegrationController } from '@/modules/integrations/integration.controller.js';
import { TriageController } from '@/modules/triage/triage.controller.js';
import {
  authService,
  emailReplyService,
  emailService,
  gmailService,
  triageService,
} from './services.js';

export const authController = new AuthController(authService);

export const emailController = new EmailController(emailService);
export const emailReplyController = new EmailReplyController(emailReplyService);

export const integrationController = new IntegrationController();
export const gmailController = new GmailController(gmailService);

export const triageController = new TriageController(triageService);
