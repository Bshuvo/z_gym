import { z } from 'zod';
import { paginationSchema } from '../utils/pagination';

export const exerciseSchema = z.object({
  name: z.string().trim().min(2).max(100),
  instructions: z.string().trim().max(1000).optional(),
  sets: z.number().int().min(1).max(20),
  reps: z.number().int().min(1).max(200),
  durationMinutes: z.number().int().min(1).max(300).nullable().optional(),
  restSeconds: z.number().int().min(0).max(1200).nullable().optional(),
  orderIndex: z.number().int().min(1).optional(), // default: added at the end
});

export const updateExerciseSchema = exerciseSchema.partial();

export const createPlanSchema = z
  .object({
    memberId: z.number().int().positive(),
    trainerId: z.number().int().positive().optional(), // admins only; trainers use their own id
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(1000).optional(),
    startDate: z.coerce.date(),
    endDate: z.coerce.date().optional(),
    exercises: z.array(exerciseSchema).max(50).default([]),
  })
  .refine((plan) => !plan.endDate || plan.endDate >= plan.startDate, {
    message: 'End date cannot be before the start date',
    path: ['endDate'],
  });

export const updatePlanSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((plan) => !plan.startDate || !plan.endDate || plan.endDate >= plan.startDate, {
    message: 'End date cannot be before the start date',
    path: ['endDate'],
  });

export const progressSchema = z.object({
  exerciseId: z.number().int().positive().optional(),
  setsCompleted: z.number().int().min(0).max(100).optional(),
  repsCompleted: z.number().int().min(0).max(1000).optional(),
  weightKg: z.number().min(0).max(1000).optional(),
  notes: z.string().trim().max(500).optional(),
  completedAt: z.coerce.date().optional(),
});

export const listPlansQuerySchema = paginationSchema.extend({
  memberId: z.coerce.number().int().positive().optional(),
  isActive: z.enum(['true', 'false']).optional(),
});

export const exerciseIdParamSchema = z.object({ exerciseId: z.coerce.number().int().positive() });

export type ExerciseInput = z.infer<typeof exerciseSchema>;
export type CreateWorkoutPlanInput = z.infer<typeof createPlanSchema>;
export type ListPlansQuery = z.infer<typeof listPlansQuerySchema>;
