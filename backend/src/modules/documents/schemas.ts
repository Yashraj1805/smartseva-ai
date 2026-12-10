import { z } from 'zod';

export const documentTypes = ['AADHAAR', 'RESIDENCE_PROOF', 'INCOME_PROOF', 'AFFIDAVIT', 'PHOTO', 'OTHER'] as const;

export const addDocumentSchema = z.object({
  type: z.enum(documentTypes),
  fileName: z.string().min(1).max(255),
});

export const verifyDocumentSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED', 'MISSING']),
  remarks: z.string().max(500).optional(),
}).refine((data) => data.status !== 'REJECTED' || !!data.remarks, {
  message: 'remarks is required when rejecting a document',
  path: ['remarks'],
});
