import { z } from 'zod';

export const createUserSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(100),
  role: z.enum(['ADMIN', 'SUPERVISOR', 'OFFICER']),
  jurisdiction: z.string().min(2).max(120),
});

export const updateUserSchema = z
  .object({
    name: z.string().min(2).max(120),
    role: z.enum(['ADMIN', 'SUPERVISOR', 'OFFICER']),
    jurisdiction: z.string().min(2).max(120),
    active: z.boolean(),
  })
  .partial();

export const listUsersQuerySchema = z.object({
  role: z.enum(['ADMIN', 'SUPERVISOR', 'OFFICER']).optional(),
  jurisdiction: z.string().optional(),
});
