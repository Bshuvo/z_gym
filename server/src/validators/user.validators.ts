import { z } from 'zod';
import { paginationSchema } from '../utils/pagination';
import { emailSchema, nameSchema, passwordSchema } from './common';

export const listUsersQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  role: z.enum(['ADMIN', 'RECEPTIONIST', 'TRAINER', 'MEMBER']).optional(),
});

export const createStaffSchema = z.object({
  firstName: nameSchema,
  lastName: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: z.string().trim().max(30).optional(),
  role: z.enum(['ADMIN', 'RECEPTIONIST']),
});

export const changeRoleSchema = z.object({ role: z.enum(['ADMIN', 'RECEPTIONIST']) });
