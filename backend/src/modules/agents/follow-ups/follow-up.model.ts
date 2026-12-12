import { Schema, model } from "mongoose";
import type { Evidence, FollowUp } from "./follow-up.types.js";

const evidenceSchema = new Schema<Evidence>(
  {
    emailId: { type: Schema.Types.ObjectId, required: true },
    quote: { type: String, required: true },
  },
  { _id: false },
);

const schema = new Schema<FollowUp>(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    connectedAccountId: { type: Schema.Types.ObjectId, required: true },
    threadId: { type: String, required: true },
    description: { type: String, required: true },
    commitment: { type: evidenceSchema, required: true },
    completion: { type: evidenceSchema, default: null },
    remarks: { type: evidenceSchema, default: null },
  },
  { timestamps: true },
);

schema.index({ connectedAccountId: 1, threadId: 1 }, { unique: true });

export const FollowUpModel = model<FollowUp>('FollowUp', schema);
