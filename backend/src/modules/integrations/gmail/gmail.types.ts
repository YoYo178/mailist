import type { IEmailAttachment } from '@/modules/emails/email.types.js';
import type { IConnectedAccount } from './gmail.model.js';

export interface IOauthState {
  userId: string;
  sessionId: string;
  upgradeEmail?: string;
}

export interface IParsedGmailMessage {
  attachments: IEmailAttachment[];
  messageId: string;
  threadId: string;
  labelIds: string[];
  from: string | null;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string | null;
  date: Date | null;
  textBody: string | null;
  htmlBody: string | null;
  snippet: string | null;
}

export interface GmailSyncJobData {
  userId: string;
  accountId?: string;
}

export interface GmailSyncJobResult {
  success: boolean;
  userId: string;
}

export interface IAccountStatus {
  connected: boolean;
  email: IConnectedAccount['email'] | null;
  syncStatus: IConnectedAccount['syncStatus'] | null;
  lastSyncedAt: IConnectedAccount['lastSyncedAt'];
  syncError: IConnectedAccount['syncError'];
}

export interface IGmailApiError {
  code?: string;
  response?: {
    status?: number;
    headers?: {
      get?: (name: string) => unknown;
      [key: string]: unknown;
    };
    data?: {
      error?: {
        errors?: Array<{ reason?: string }>;
      };
    };
  };
}
