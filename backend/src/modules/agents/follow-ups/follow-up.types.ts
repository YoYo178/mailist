import type { Types } from 'mongoose';

export interface Evidence {
  emailId: Types.ObjectId;
  quote: string;
}

export interface FollowUpKey {
  userId: Types.ObjectId;
  connectedAccountId: Types.ObjectId;
  threadId: string;
}

export interface FollowUp extends FollowUpKey {
  description: string;
  commitment: Evidence;
  completion: Evidence | null;
  remarks?: Evidence | null;
}
