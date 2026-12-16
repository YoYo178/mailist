import { model, Schema } from 'mongoose';
import type { IEmail } from './email.types.js';

const emailSchema = new Schema<IEmail>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    connectedAccountId: { type: Schema.Types.ObjectId, ref: 'ConnectedAccount', required: true },

    messageId: { type: String, required: true },
    threadId: { type: String, required: true },

    labelIds: { type: [String], default: [] },

    from: { type: String, default: null },
    to: { type: [String], default: [] },
    cc: { type: [String], default: [] },
    bcc: { type: [String], default: [] },

    subject: { type: String, default: null },
    date: { type: Date, default: null },

    textBody: { type: String, default: null },
    htmlBody: { type: String, default: null },
    snippet: { type: String, default: null },

    attachments: {
      type: [
        {
          filename: { type: String, required: true },
          mimeType: { type: String, default: null },
          attachmentId: { type: String, default: null },
          size: { type: Number, default: 0 },
          contentId: { type: String, default: null },
          disposition: { type: String, default: null },
        },
      ],
      default: [],
    },

    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

emailSchema.index({ connectedAccountId: 1, messageId: 1 }, { unique: true });
emailSchema.index({ userId: 1, date: -1 });
emailSchema.index({ userId: 1, threadId: 1 });

export const Email = model<IEmail>('Email', emailSchema);
