// Membership plans (the products a gym sells).
import type { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthUser } from '../types/express';
import { logActivity } from '../utils/activityLog';
import { AppError } from '../utils/AppError';
import type { CreatePlanInput, UpdatePlanInput } from '../validators/plan.validators';

export function listPlans(role: Role) {
  // Staff see inactive plans too (so they can re-activate them); everyone else only sees active ones.
  const isStaff = role === 'ADMIN' || role === 'RECEPTIONIST';
  return prisma.membershipPlan.findMany({
    where: isStaff ? {} : { isActive: true },
    orderBy: [{ isActive: 'desc' }, { price: 'asc' }],
  });
}

export async function createPlan(input: CreatePlanInput, actor: AuthUser) {
  return prisma.$transaction(async (tx) => {
    const plan = await tx.membershipPlan.create({ data: input });
    await logActivity(tx, {
      actorId: actor.id,
      action: 'PLAN_CREATED',
      entity: 'MembershipPlan',
      entityId: plan.id,
      details: `Created plan "${plan.name}"`,
    });
    return plan;
  });
}

export async function updatePlan(id: number, input: UpdatePlanInput, actor: AuthUser) {
  const existing = await prisma.membershipPlan.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Membership plan not found.');
  return prisma.$transaction(async (tx) => {
    const plan = await tx.membershipPlan.update({ where: { id }, data: input });
    await logActivity(tx, {
      actorId: actor.id,
      action: input.isActive === false ? 'PLAN_DEACTIVATED' : 'PLAN_UPDATED',
      entity: 'MembershipPlan',
      entityId: id,
      details: `Updated plan "${plan.name}"`,
    });
    return plan;
  });
}
