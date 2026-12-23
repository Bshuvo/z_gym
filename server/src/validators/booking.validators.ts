import { z } from 'zod';
import { paginationSchema } from '../utils/pagination';
import { dateStringSchema } from './common';

export const createBookingSchema = z.object({
  memberId: z.number().int().positive().optional(), // only admins may book for someone else
  trainerId: z.number().int().positive(),
  startTime: z.coerce.date(),
  endTime: z.coerce.date(),
  notes: z.string().trim().max(500).optional(),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED']),
});

export const listBookingsQuerySchema = paginationSchema.extend({
  status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED']).optional(),
  trainerId: z.coerce.number().int().positive().optional(),
  memberId: z.coerce.number().int().positive().optional(),
  when: z.enum(['upcoming', 'past', 'all']).default('all'),
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
});

export const slotsQuerySchema = z.object({
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;
