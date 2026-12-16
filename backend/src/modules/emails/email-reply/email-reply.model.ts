import { model, Schema } from 'mongoose';
import type { IReplyReceipt } from './email-reply.types.js';

const receiptSchema = new Schema<IReplyReceipt>(
  {
    _id: { type: String, required: true },
    messageId: String,
  },
  { writeConcern: { w: 'majority' } },
);

export const Receipt = model<IReplyReceipt>('EmailReplyReceipt', receiptSchema);
