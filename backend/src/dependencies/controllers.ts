import { AuthController } from '@/modules/auth/auth.controller.js';
import { EmailController } from '@/modules/emails/email.controller.js';
import { GmailController } from '@/modules/integrations/gmail/gmail.controller.js';
import { IntegrationController } from '@/modules/integrations/integration.controller.js';
import { authService, emailService, gmailService, triageService } from './services.js';
import { TriageController } from '@/modules/triage/triage.controller.js';

export const authController = new AuthController(authService);
export const emailController = new EmailController(emailService, gmailService); // TODO: create IIntegrationService

export const integrationController = new IntegrationController();
export const gmailController = new GmailController(gmailService);

export const triageController = new TriageController(triageService);
