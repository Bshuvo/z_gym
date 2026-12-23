import { z } from 'zod';
import { paginationSchema } from '../utils/pagination';
import { moneySchema } from './common';

export const paymentInputSchema = z.object({
  amount: moneySchema,
  method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER']),
  notes: z.string().trim().max(255).optional(),
});

export const assignMembershipSchema = z.object({
  memberId: z.number().int().positive(),
  planId: z.number().int().positive(),
  startDate: z.coerce.date().optional(),
  payment: paymentInputSchema.optional(), // optionally record the first payment in the same transaction
});

export const renewMembershipSchema = z.object({
  planId: z.number().int().positive().optional(), // default: same plan as before
  payment: paymentInputSchema.optional(),
});

export const listMembershipsQuerySchema = paginationSchema.extend({
  status: z.enum(['PENDING', 'ACTIVE', 'EXPIRED', 'CANCELLED']).optional(),
  memberId: z.coerce.number().int().positive().optional(),
});

export const expiringQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
});

export type PaymentInput = z.infer<typeof paymentInputSchema>;
export type AssignMembershipInput = z.infer<typeof assignMembershipSchema>;
export type RenewMembershipInput = z.infer<typeof renewMembershipSchema>;
export type ListMembershipsQuery = z.infer<typeof listMembershipsQuerySchema>;
