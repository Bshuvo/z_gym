import { z } from 'zod';
import { dateStringSchema, emailSchema, nameSchema, passwordSchema } from './common';

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

// Fields a user may change about themselves. Role / isActive / email are deliberately NOT here
// (mass-assignment protection): Zod strips every key that is not listed.
export const updateProfileSchema = z.object({
  firstName: nameSchema.optional(),
  lastName: nameSchema.optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  // member-only fields
  dateOfBirth: z.coerce.date().nullable().optional(),
  gender: z.string().trim().max(30).nullable().optional(),
  address: z.string().trim().max(255).nullable().optional(),
  emergencyContact: z.string().trim().max(255).nullable().optional(),
  // trainer-only field
  bio: z.string().trim().max(1000).nullable().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
});

export { dateStringSchema };
