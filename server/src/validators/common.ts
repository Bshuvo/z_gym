import { z } from 'zod';

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address');

// Password policy (documented in the README): 8-72 characters, at least one letter and one number.
// 72 is bcrypt's limit.
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const nameSchema = z.string().trim().min(1, 'Required').max(60);
export const optionalText = z.string().trim().max(255).optional();
export const nullableText = z.string().trim().max(255).nullable().optional();

// "2026-10-30" or a full ISO date-time.
export const dateStringSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date');

export const dayStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD');

// Money: positive, at most 2 decimals.
export const moneySchema = z
  .number({ invalid_type_error: 'Amount must be a number' })
  .positive('Amount must be greater than zero')
  .max(1_000_000, 'Amount is too large')
  .multipleOf(0.01, 'Use at most 2 decimal places');

export const rangeQuerySchema = z.object({
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
});

export const isActiveBodySchema = z.object({ isActive: z.boolean() });
