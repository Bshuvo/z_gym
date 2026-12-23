import { z } from 'zod';
import { emailSchema, nameSchema, passwordSchema } from './common';

export const createTrainerSchema = z.object({
  firstName: nameSchema,
  lastName: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: z.string().trim().max(30).optional(),
  specialization: z.string().trim().min(2).max(100),
  experienceYears: z.number().int().min(0).max(60).default(0),
  bio: z.string().trim().max(1000).optional(),
});

export const updateTrainerSchema = z.object({
  specialization: z.string().trim().min(2).max(100).optional(),
  experienceYears: z.number().int().min(0).max(60).optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  isAvailable: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use the format HH:MM');

export const availabilitySchema = z.object({
  slots: z
    .array(
      z
        .object({
          dayOfWeek: z.number().int().min(0).max(6),
          startTime: timeSchema,
          endTime: timeSchema,
        })
        .refine((slot) => slot.endTime > slot.startTime, 'End time must be after start time'),
    )
    .max(50),
});

export type CreateTrainerInput = z.infer<typeof createTrainerSchema>;
export type UpdateTrainerInput = z.infer<typeof updateTrainerSchema>;
