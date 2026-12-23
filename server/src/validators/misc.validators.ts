import { z } from 'zod';
import { paginationSchema } from '../utils/pagination';

export const listAlertsQuerySchema = paginationSchema.extend({
  status: z.enum(['OPEN', 'RESOLVED']).optional(),
  type: z.enum(['INACTIVITY', 'EXPIRING_SOON', 'ATTENDANCE_DROP']).optional(),
});

export const listNotificationsQuerySchema = paginationSchema.extend({
  unread: z.enum(['true', 'false']).optional(),
});

export const listActivityLogsQuerySchema = paginationSchema.extend({
  action: z.string().trim().optional(),
  entity: z.string().trim().optional(),
});
