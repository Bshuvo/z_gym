import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { safeUserSelect } from '../models/selects';
import type { AuthUser } from '../types/express';
import { logActivity } from '../utils/activityLog';
import { AppError } from '../utils/AppError';
import { hashPassword } from '../utils/password';
import type { CreateTrainerInput, UpdateTrainerInput } from '../validators/trainer.validators';

const trainerInclude = {
  user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, isActive: true } },
} satisfies Prisma.TrainerInclude;

export async function createTrainer(input: CreateTrainerInput, actor: AuthUser) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new AppError(409, 'A user with this email already exists.');

  const passwordHash = await hashPassword(input.password);
  return prisma.$transaction(async (tx) => {
    const trainer = await tx.trainer.create({
      data: {
        specialization: input.specialization,
        experienceYears: input.experienceYears,
        bio: input.bio,
        user: {
          create: {
            email: input.email,
            passwordHash,
            firstName: input.firstName,
            lastName: input.lastName,
            phone: input.phone,
            role: 'TRAINER',
          },
        },
      },
      include: { user: { select: safeUserSelect } },
    });
    await logActivity(tx, {
      actorId: actor.id,
      action: 'TRAINER_CREATED',
      entity: 'Trainer',
      entityId: trainer.id,
      details: `Created trainer ${input.email}`,
    });
    return trainer;
  });
}

// Staff see every trainer; members/trainers only see trainers who are still working at the gym.
export function listTrainers(user: AuthUser) {
  const isAdmin = user.role === 'ADMIN' || user.role === 'RECEPTIONIST';
  return prisma.trainer.findMany({
    where: isAdmin ? {} : { isActive: true },
    include: { ...trainerInclude, availability: { orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] } },
    orderBy: { user: { firstName: 'asc' } },
  });
}

export async function getTrainer(id: number, user: AuthUser) {
  const trainer = await prisma.trainer.findUnique({
    where: { id },
    include: { ...trainerInclude, availability: { orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] } },
  });
  if (!trainer) throw new AppError(404, 'Trainer not found.');
  const isStaff = user.role === 'ADMIN' || user.role === 'RECEPTIONIST';
  if (!trainer.isActive && !isStaff && user.trainerId !== id) throw new AppError(404, 'Trainer not found.');
  return trainer;
}

export async function updateTrainer(id: number, input: UpdateTrainerInput, actor: AuthUser) {
  const isAdmin = actor.role === 'ADMIN';
  const isSelf = actor.role === 'TRAINER' && actor.trainerId === id;
  if (!isAdmin && !isSelf) throw new AppError(403, 'You can only edit your own trainer profile.');

  const trainer = await prisma.trainer.findUnique({ where: { id } });
  if (!trainer) throw new AppError(404, 'Trainer not found.');

  // Trainers may only change bio + availability flag. Admins may change everything.
  const data: Prisma.TrainerUpdateInput = isAdmin
    ? input
    : { bio: input.bio, isAvailable: input.isAvailable };

  return prisma.$transaction(async (tx) => {
    const updated = await tx.trainer.update({ where: { id }, data, include: trainerInclude });
    await logActivity(tx, {
      actorId: actor.id,
      action: input.isActive === false ? 'TRAINER_DEACTIVATED' : 'TRAINER_UPDATED',
      entity: 'Trainer',
      entityId: id,
      details: 'Trainer profile updated',
    });
    return updated;
  });
}

export async function replaceAvailability(
  trainerId: number,
  slots: { dayOfWeek: number; startTime: string; endTime: string }[],
  actor: AuthUser,
) {
  const isAdmin = actor.role === 'ADMIN';
  const isSelf = actor.role === 'TRAINER' && actor.trainerId === trainerId;
  if (!isAdmin && !isSelf) throw new AppError(403, 'You can only edit your own availability.');
  const trainer = await prisma.trainer.findUnique({ where: { id: trainerId } });
  if (!trainer) throw new AppError(404, 'Trainer not found.');

  // Delete + insert inside one transaction: either the whole new schedule is saved, or nothing.
  return prisma.$transaction(async (tx) => {
    await tx.trainerAvailability.deleteMany({ where: { trainerId } });
    await tx.trainerAvailability.createMany({ data: slots.map((slot) => ({ ...slot, trainerId })) });
    return tx.trainerAvailability.findMany({
      where: { trainerId },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  });
}

// Members a trainer works with = members who have (non-cancelled) bookings or plans with them.
export async function listTrainerMembers(trainerId: number) {
  return prisma.member.findMany({
    where: {
      OR: [
        { bookings: { some: { trainerId, status: { not: 'CANCELLED' } } } },
        { workoutPlans: { some: { trainerId } } },
      ],
    },
    select: {
      id: true,
      user: { select: { firstName: true, lastName: true, email: true, phone: true } },
      bookings: {
        where: { trainerId, status: { in: ['PENDING', 'CONFIRMED'] }, startTime: { gte: new Date() } },
        orderBy: { startTime: 'asc' },
        take: 1,
        select: { startTime: true },
      },
    },
    orderBy: { user: { firstName: 'asc' } },
  });
}
