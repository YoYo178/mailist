import z from 'zod';

export const evidenceSchema = z.object({
  emailId: z.string(),
  quote: z.string().trim().min(1).max(500),
});

export type TProposedEvidence = z.infer<typeof evidenceSchema>;

export const decisionSchema = z.object({
  commitment: evidenceSchema.extend({ description: z.string().trim().min(1).max(200) }).nullable(),
  completion: evidenceSchema.nullable(),
  remarks: evidenceSchema.nullable(),
});

export type TDecision = z.infer<typeof decisionSchema>;
