import { z } from 'zod';

export const transitionSchema = z
  .object({
    action: z.enum(['ADVANCE', 'RETURN']),
    reason: z.string().min(5).max(500).optional(),
  })
  .refine((data) => data.action !== 'RETURN' || !!data.reason, {
    message: 'reason is required when returning an application for correction',
    path: ['reason'],
  });

export const decisionSchema = z
  .object({
    outcome: z.enum(['APPROVED', 'REJECTED']),
    reason: z.string().min(5).max(1000).optional(),
    usedAiDraft: z.boolean().optional().default(false),
  })
  .refine((data) => data.outcome !== 'REJECTED' || !!data.reason, {
    message: 'reason is required when rejecting an application',
    path: ['reason'],
  });
