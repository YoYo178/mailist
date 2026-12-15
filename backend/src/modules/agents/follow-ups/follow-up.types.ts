import type { Types } from 'mongoose';

export interface IEvidence {
  emailId: Types.ObjectId;
  quote: string;
}

export interface IFollowUpKey {
  userId: Types.ObjectId;
  connectedAccountId: Types.ObjectId;
  threadId: string;
}

export interface IFollowUp extends IFollowUpKey {
  description: string;
  commitment: IEvidence;
  completion: IEvidence | null;
  remarks?: IEvidence | null;
}

export interface IFollowUpMessage extends IFollowUpKey {
  _id: Types.ObjectId;
  date: Date | null;
  textBody: string | null;
  snippet: string | null;
  sentByOwner: boolean;
}

export interface IFollowUpMailbox {
  getMessage(emailId: string, userId: string): Promise<IFollowUpMessage | null>;
  getThread(userId: string, threadId: string): Promise<IFollowUpMessage[]>;
  isConnected(accountId: string): Promise<boolean>;
}

export type TRecentMessage = { email: IFollowUpMessage; body: string };
