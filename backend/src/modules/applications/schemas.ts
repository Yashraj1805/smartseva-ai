import { z } from 'zod';

export const applicationPurposes = [
  'SCHOLARSHIP',
  'GOVERNMENT_SCHEME',
  'EMPLOYMENT',
  'COLLEGE_ADMISSION',
  'COURT_PROCEEDING',
  'OTHER',
] as const;

export const priorities = ['LOW', 'NORMAL', 'HIGH'] as const;

export const createApplicationSchema = z.object({
  applicantName: z.string().min(2).max(120),
  fatherOrHusbandName: z.string().min(2).max(120),
  phone: z.string().regex(/^[0-9]{10}$/, 'Phone must be a 10-digit number'),
  address: z.string().min(5).max(500),
  jurisdiction: z.string().min(2).max(120),
  purpose: z.enum(applicationPurposes),
  occupation: z.string().min(2).max(120),
  declaredAnnualIncome: z.coerce.number().min(0).max(100000000),
  familyMemberCount: z.coerce.number().int().min(1).max(50).default(1),
  priority: z.enum(priorities).default('NORMAL'),
  assignedOfficerId: z.string().uuid().optional(),
});

export const updateApplicationSchema = z
  .object({
    applicantName: z.string().min(2).max(120),
    fatherOrHusbandName: z.string().min(2).max(120),
    phone: z.string().regex(/^[0-9]{10}$/, 'Phone must be a 10-digit number'),
    address: z.string().min(5).max(500),
    occupation: z.string().min(2).max(120),
    declaredAnnualIncome: z.coerce.number().min(0).max(100000000),
    familyMemberCount: z.coerce.number().int().min(1).max(50),
    priority: z.enum(priorities),
    assignedOfficerId: z.string().uuid().nullable(),
  })
  .partial();

export const listApplicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  status: z.enum(['PENDING', 'RETURNED', 'APPROVED', 'REJECTED']).optional(),
  stage: z.enum(['RECEIVED', 'DOCUMENT_VERIFICATION', 'REVIEW', 'FINAL_DECISION']).optional(),
  priority: z.enum(priorities).optional(),
  assignedOfficerId: z.string().uuid().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});
