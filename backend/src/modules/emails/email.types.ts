import type { IFollowUp } from '@/modules/agents/follow-ups/follow-up.types.js';
import type { ITriage, TTriageCategory, TTriagePriority } from '@/modules/triage/triage.types.js';
import type {
  IBaseMongoDocumentWithTimestamp,
  TMongoFieldsWithTimestamp,
} from '@/types/mongodb.types.js';
import type { Types } from 'mongoose';

export interface IEmailAttachment {
  filename: string;
  mimeType: string | null;
  attachmentId: string | null;
  size: number;
  contentId: string | null;
  disposition: string | null;
}

export interface IEmail extends IBaseMongoDocumentWithTimestamp {
  userId: Types.ObjectId;
  connectedAccountId: Types.ObjectId;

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

  attachments: IEmailAttachment[];

  reviewedAt: Date | null;
}

export type TInputEmail = Omit<IEmail, TMongoFieldsWithTimestamp | 'reviewedAt'>;

export interface IEmailListFilters {
  priority?: TTriagePriority;
  category?: TTriageCategory;
  reviewed?: boolean;
}

export interface IEmailWithTriage extends IEmail {
  triage: ITriage | null;
}

export interface IEmailThreadDetails {
  threadId: string;
  messages: IEmailWithTriage[];
  followUp: Required<
    Pick<IFollowUp, 'description' | 'commitment' | 'completion' | 'remarks'>
  > | null;
}

export interface IEmailListResult {
  emails: IEmailWithTriage[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
