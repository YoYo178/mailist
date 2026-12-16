import { TRIAGE_CATEGORIES, TRIAGE_PRIORITIES } from '@/modules/triage/triage.types.js';
import z from 'zod';

export const emailListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),

  limit: z.coerce.number().int().positive().max(100).default(20),

  priority: z.enum(TRIAGE_PRIORITIES).optional(),

  category: z.enum(TRIAGE_CATEGORIES).optional(),

  reviewed: z
    .enum(['false', 'true'])
    .transform((value) => value === 'true')
    .optional(),
});

export type TEmailListQuery = z.infer<typeof emailListQuerySchema>;

export const emailIdParamsSchema = z.object({
  emailId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid email ID'),
});

export type TEmailIdParams = z.infer<typeof emailIdParamsSchema>;

export const emailThreadIdParamsSchema = z.object({
  threadId: z.string().min(1).max(100),
});

export type TEmailThreadIdParams = z.infer<typeof emailThreadIdParamsSchema>;

export const emailReviewedBodySchema = z.object({
  reviewed: z.boolean(),
});

export const approveEmailReplySchema = z.object({
  approval: z.string().regex(/^[a-f\d]{64}$/),
});

export type TEmailReviewedBody = z.infer<typeof emailReviewedBodySchema>;
