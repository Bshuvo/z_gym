import { z } from 'zod';
import { paginationSchema } from '../utils/pagination';
import { dateStringSchema, moneySchema } from './common';

export const createPaymentSchema = z.object({
  memberId: z.number().int().positive(),
  membershipId: z.number().int().positive().optional(),
  amount: moneySchema,
  method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER']),
  status: z.enum(['PAID', 'PENDING']).default('PAID'),
  notes: z.string().trim().max(255).optional(),
});

export const updatePaymentStatusSchema = z.object({
  status: z.enum(['PAID', 'PENDING', 'FAILED', 'CANCELLED']),
});

export const listPaymentsQuerySchema = paginationSchema.extend({
  memberId: z.coerce.number().int().positive().optional(),
  status: z.enum(['PAID', 'PENDING', 'FAILED', 'CANCELLED']).optional(),
  method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER']).optional(),
  search: z.string().trim().optional(), // receipt reference
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
