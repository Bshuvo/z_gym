import { z } from 'zod';
import { paginationSchema } from '../utils/pagination';
import { dayStringSchema } from './common';

export const qrBodySchema = z.object({
  qrCode: z.string().trim().min(3, 'Enter the member QR value').max(100),
});

export const listAttendanceQuerySchema = paginationSchema.extend({
  date: dayStringSchema.optional(),
  search: z.string().trim().optional(),
  memberId: z.coerce.number().int().positive().optional(),
});

export type ListAttendanceQuery = z.infer<typeof listAttendanceQuerySchema>;
