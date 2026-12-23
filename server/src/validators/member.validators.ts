import { z } from 'zod';
import { paginationSchema } from '../utils/pagination';
import { emailSchema, nameSchema, passwordSchema } from './common';

export const createMemberSchema = z.object({
  firstName: nameSchema,
  lastName: nameSchema,
  email: emailSchema,
  password: passwordSchema, // initial password chosen by staff; the member can change it later
  phone: z.string().trim().max(30).optional(),
  dateOfBirth: z.coerce.date().optional(),
  gender: z.string().trim().max(30).optional(),
  address: z.string().trim().max(255).optional(),
  emergencyContact: z.string().trim().max(255).optional(),
});

export const updateMemberSchema = z.object({
  firstName: nameSchema.optional(),
  lastName: nameSchema.optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  dateOfBirth: z.coerce.date().nullable().optional(),
  gender: z.string().trim().max(30).nullable().optional(),
  address: z.string().trim().max(255).nullable().optional(),
  emergencyContact: z.string().trim().max(255).nullable().optional(),
});

export const listMembersQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  status: z.enum(['active', 'inactive']).optional(), // account status
  membershipStatus: z.enum(['ACTIVE', 'EXPIRED', 'NONE']).optional(),
});

export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;
