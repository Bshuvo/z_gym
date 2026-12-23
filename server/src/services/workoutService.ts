import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthUser } from '../types/express';
import { logActivity } from '../utils/activityLog';
import { AppError } from '../utils/AppError';
import { buildPageMeta, getPagination } from '../utils/pagination';
import type {
  CreateWorkoutPlanInput,
  ExerciseInput,
  ListPlansQuery,
} from '../validators/workout.validators';
import { createNotification } from './notificationService';

const planInclude = {
  member: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
  trainer: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
  exercises: { orderBy: { orderIndex: 'asc' as const } },
} satisfies Prisma.WorkoutPlanInclude;

// A trainer may coach a member only if they already work together (a non-cancelled booking
// or an existing plan). This stops trainers from touching arbitrary members.
async function assertTrainerMayCoachMember(trainerId: number, memberId: number) {
  const related = await prisma.member.findFirst({
    where: {
      id: memberId,
      OR: [
        { bookings: { some: { trainerId, status: { not: 'CANCELLED' } } } },
        { workoutPlans: { some: { trainerId } } },
      ],
    },
    select: { id: true },
  });
  if (!related) throw new AppError(403, 'You can only create plans for members who have booked you.');
}

function assertCanView(user: AuthUser, plan: { memberId: number; trainerId: number | null }) {
  const allowed =
    user.role === 'ADMIN' ||
    (user.role === 'MEMBER' && user.memberId === plan.memberId) ||
    (user.role === 'TRAINER' && user.trainerId !== null && user.trainerId === plan.trainerId);
  if (!allowed) throw new AppError(403, 'You do not have access to this workout plan.');
}

function assertCanEdit(user: AuthUser, plan: { trainerId: number | null }) {
  const allowed =
    user.role === 'ADMIN' || (user.role === 'TRAINER' && user.trainerId !== null && user.trainerId === plan.trainerId);
  if (!allowed) throw new AppError(403, 'You cannot edit this workout plan.');
}

async function findPlanOrThrow(id: number) {
  const plan = await prisma.workoutPlan.findUnique({ where: { id }, include: planInclude });
  if (!plan) throw new AppError(404, 'Workout plan not found.');
  return plan;
}

export async function createPlan(user: AuthUser, input: CreateWorkoutPlanInput) {
  let trainerId: number | null = null;
  if (user.role === 'TRAINER') {
    if (!user.trainerId) throw new AppError(403, 'Trainer profile not found.');
    trainerId = user.trainerId; // trainers always create plans under their own id
    await assertTrainerMayCoachMember(trainerId, input.memberId);
  } else if (user.role === 'ADMIN') {
    trainerId = input.trainerId ?? null;
    if (trainerId) {
      const trainer = await prisma.trainer.findUnique({ where: { id: trainerId } });
      if (!trainer) throw new AppError(404, 'Trainer not found.');
    }
  } else {
    throw new AppError(403, 'You do not have permission to create workout plans.');
  }

  const member = await prisma.member.findUnique({
    where: { id: input.memberId },
    select: { id: true, userId: true },
  });
  if (!member) throw new AppError(404, 'Member not found.');

  return prisma.$transaction(async (tx) => {
    const plan = await tx.workoutPlan.create({
      data: {
        name: input.name,
        description: input.description,
        memberId: input.memberId,
        trainerId,
        startDate: input.startDate,
        endDate: input.endDate,
        exercises: {
          create: input.exercises.map((exercise, index) => ({
            name: exercise.name,
            instructions: exercise.instructions,
            sets: exercise.sets,
            reps: exercise.reps,
            durationMinutes: exercise.durationMinutes,
            restSeconds: exercise.restSeconds,
            orderIndex: exercise.orderIndex ?? index + 1,
          })),
        },
      },
      include: planInclude,
    });
    await createNotification(tx, {
      userId: member.userId,
      title: 'New workout plan',
      message: `A new workout plan "${plan.name}" has been assigned to you.`,
      type: 'WORKOUT',
    });
    await logActivity(tx, {
      actorId: user.id,
      action: 'WORKOUT_PLAN_CREATED',
      entity: 'WorkoutPlan',
      entityId: plan.id,
      details: `Created plan "${plan.name}" for member #${input.memberId}`,
    });
    return plan;
  });
}

export async function listPlans(user: AuthUser, query: ListPlansQuery) {
  const and: Prisma.WorkoutPlanWhereInput[] = [];
  if (user.role === 'MEMBER') and.push({ memberId: user.memberId ?? -1 });
  else if (user.role === 'TRAINER') and.push({ trainerId: user.trainerId ?? -1 });
  else if (user.role !== 'ADMIN') throw new AppError(403, 'You do not have access to workout plans.');
  else if (query.memberId) and.push({ memberId: query.memberId });

  if (user.role === 'TRAINER' && query.memberId) and.push({ memberId: query.memberId });
  if (query.isActive) and.push({ isActive: query.isActive === 'true' });

  const where: Prisma.WorkoutPlanWhereInput = { AND: and };
  const [items, total] = await prisma.$transaction([
    prisma.workoutPlan.findMany({
      where,
      include: { ...planInclude, exercises: { select: { id: true } } },
      orderBy: { createdAt: 'desc' },
      ...getPagination(query),
    }),
    prisma.workoutPlan.count({ where }),
  ]);
  return { items, meta: buildPageMeta(query, total) };
}

export async function getPlan(id: number, user: AuthUser) {
  const plan = await findPlanOrThrow(id);
  assertCanView(user, plan);
  return plan;
}

export async function updatePlan(
  id: number,
  user: AuthUser,
  input: { name?: string; description?: string | null; startDate?: Date; endDate?: Date | null; isActive?: boolean },
) {
  const plan = await findPlanOrThrow(id);
  assertCanEdit(user, plan);
  return prisma.$transaction(async (tx) => {
    const updated = await tx.workoutPlan.update({ where: { id }, data: input, include: planInclude });
    await logActivity(tx, {
      actorId: user.id,
      action: 'WORKOUT_PLAN_UPDATED',
      entity: 'WorkoutPlan',
      entityId: id,
      details: `Updated plan "${updated.name}"`,
    });
    return updated;
  });
}

export async function addExercise(planId: number, user: AuthUser, input: ExerciseInput) {
  const plan = await findPlanOrThrow(planId);
  assertCanEdit(user, plan);
  const last = await prisma.workoutExercise.aggregate({ where: { planId }, _max: { orderIndex: true } });
  return prisma.$transaction(async (tx) => {
    const exercise = await tx.workoutExercise.create({
      data: {
        planId,
        name: input.name,
        instructions: input.instructions,
        sets: input.sets,
        reps: input.reps,
        durationMinutes: input.durationMinutes,
        restSeconds: input.restSeconds,
        orderIndex: input.orderIndex ?? (last._max.orderIndex ?? 0) + 1,
      },
    });
    await logActivity(tx, {
      actorId: user.id,
      action: 'WORKOUT_PLAN_UPDATED',
      entity: 'WorkoutPlan',
      entityId: planId,
      details: `Added exercise "${exercise.name}"`,
    });
    return exercise;
  });
}

async function findExerciseWithPlan(exerciseId: number) {
  const exercise = await prisma.workoutExercise.findUnique({
    where: { id: exerciseId },
    include: { plan: true },
  });
  if (!exercise) throw new AppError(404, 'Exercise not found.');
  return exercise;
}

export async function updateExercise(exerciseId: number, user: AuthUser, input: Partial<ExerciseInput>) {
  const exercise = await findExerciseWithPlan(exerciseId);
  assertCanEdit(user, exercise.plan);
  return prisma.$transaction(async (tx) => {
    const updated = await tx.workoutExercise.update({ where: { id: exerciseId }, data: input });
    await logActivity(tx, {
      actorId: user.id,
      action: 'WORKOUT_PLAN_UPDATED',
      entity: 'WorkoutPlan',
      entityId: exercise.planId,
      details: `Edited exercise "${updated.name}"`,
    });
    return updated;
  });
}

export async function deleteExercise(exerciseId: number, user: AuthUser) {
  const exercise = await findExerciseWithPlan(exerciseId);
  assertCanEdit(user, exercise.plan);
  await prisma.$transaction(async (tx) => {
    await tx.workoutExercise.delete({ where: { id: exerciseId } });
    await logActivity(tx, {
      actorId: user.id,
      action: 'WORKOUT_PLAN_UPDATED',
      entity: 'WorkoutPlan',
      entityId: exercise.planId,
      details: `Removed exercise "${exercise.name}"`,
    });
  });
}

// Progress = a log of what the member actually did. Members record their own; trainers/admins read it.
export async function recordProgress(
  planId: number,
  user: AuthUser,
  input: {
    exerciseId?: number;
    setsCompleted?: number;
    repsCompleted?: number;
    weightKg?: number;
    notes?: string;
    completedAt?: Date;
  },
) {
  if (user.role !== 'MEMBER' || !user.memberId) {
    throw new AppError(403, 'Only members can record their own workout progress.');
  }
  const plan = await findPlanOrThrow(planId);
  assertCanView(user, plan);
  if (input.exerciseId && !plan.exercises.some((exercise) => exercise.id === input.exerciseId)) {
    throw new AppError(400, 'This exercise does not belong to the workout plan.');
  }
  return prisma.workoutProgress.create({
    data: {
      memberId: user.memberId,
      planId,
      exerciseId: input.exerciseId,
      setsCompleted: input.setsCompleted,
      repsCompleted: input.repsCompleted,
      weightKg: input.weightKg,
      notes: input.notes,
      completedAt: input.completedAt,
    },
    include: { exercise: { select: { name: true } } },
  });
}

export async function listProgress(planId: number, user: AuthUser) {
  const plan = await findPlanOrThrow(planId);
  assertCanView(user, plan);
  return prisma.workoutProgress.findMany({
    where: { planId },
    include: { exercise: { select: { name: true } } },
    orderBy: { completedAt: 'desc' },
    take: 200,
  });
}
