import z from 'zod';
import { ACTION_ITEM_STATUSES, TRIAGE_CATEGORIES, TRIAGE_PRIORITIES } from './triage.types.js';
import mongoose from 'mongoose';

export const triageOutputSchema = z.object({
  category: z.enum(TRIAGE_CATEGORIES),

  priority: z.enum(TRIAGE_PRIORITIES),

  summary: z.string().min(1),

  actionItems: z.array(
    z.object({
      description: z.string().min(1),
      deadline: z.iso.datetime().nullable(),
    }),
  ),

  suggestedReply: z.string().nullable(),
});

export type TTriageOutput = z.infer<typeof triageOutputSchema>;

export const triageResponseSchema = z.union([
  z.strictObject({ reason: z.enum(['none']) }),
  z.strictObject({
    reason: z.enum(['new_request', 'needs_reply', 'urgency_changed', 'resolved']),
    triage: triageOutputSchema,
  }),
]);

export const actionItemParamsSchema = z.object({
  emailId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid email ID',
  }),
  actionItemId: z.string().min(1, 'Action item ID is required'),
});

export const updateActionItemStatusBodySchema = z.object({
  status: z.enum(ACTION_ITEM_STATUSES),
});

export const emailIdParamsSchema = z.object({
  emailId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid email ID',
  }),
});

export const updateSuggestedReplyBodySchema = z.object({
  suggestedReply: z.string().trim().max(10000).nullable(),
});
