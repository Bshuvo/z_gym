import { z } from 'zod';
import { moneySchema } from './common';

export const createPlanSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(100),
  description: z.string().trim().max(500).optional(),
  durationDays: z.number().int().min(1).max(3650),
  price: moneySchema,
});

export const updatePlanSchema = createPlanSchema
  .partial()
  .extend({ isActive: z.boolean().optional() });

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
