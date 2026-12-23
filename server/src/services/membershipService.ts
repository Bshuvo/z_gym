import type { PaymentStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthUser } from '../types/express';
import { logActivity } from '../utils/activityLog';
import { AppError } from '../utils/AppError';
import { addDays } from '../utils/dates';
import {
  calculateMembershipEnd,
  calculateMembershipStart,
  initialMembershipStatus,
  roundMoney,
} from '../utils/membershipRules';
import { buildPageMeta, getPagination } from '../utils/pagination';
import type {
  AssignMembershipInput,
  ListMembershipsQuery,
  RenewMembershipInput,
} from '../validators/membership.validators';
import { createPaymentRecord } from './paymentService';

// Memberships store a status, but time passes without anyone clicking a button. This function
// brings the stored statuses in line with the calendar. It runs before reads that depend on
// status AND every night from the scheduled job.
export async function syncMembershipStatuses(client: Prisma.TransactionClient = prisma) {
  const now = new Date();
  await client.membership.updateMany({
    where: { status: { in: ['ACTIVE', 'PENDING'] }, endDate: { lt: now } },
    data: { status: 'EXPIRED' },
  });
  await client.membership.updateMany({
    where: { status: 'PENDING', startDate: { lte: now }, endDate: { gte: now } },
    data: { status: 'ACTIVE' },
  });
}

const membershipInclude = {
  plan: { select: { id: true, name: true, durationDays: true } },
  member: { select: { id: true, user: { select: { firstName: true, lastName: true, email: true } } } },
  payments: { select: { amount: true, status: true } },
} satisfies Prisma.MembershipInclude;

// Adds "amountPaid" and "outstanding" (price minus PAID payments) to a membership.
function withBalance<
  T extends { price: Prisma.Decimal; payments: { amount: Prisma.Decimal; status: PaymentStatus }[] },
>(membership: T) {
  const paid = membership.payments
    .filter((payment) => payment.status === 'PAID')
    .reduce((sum, payment) => sum + Number(payment.amount), 0);
  return {
    ...membership,
    amountPaid: roundMoney(paid),
    outstanding: Math.max(roundMoney(Number(membership.price) - paid), 0),
  };
}

interface AssignInput extends AssignMembershipInput {
  actor: AuthUser;
  renewedFromId?: number;
}

export async function assignMembership(input: AssignInput) {
  return prisma.$transaction(async (tx) => {
    // Lock this member's row so two staff members cannot assign overlapping memberships at the
    // same moment. The second request waits here until the first transaction finishes.
    await tx.$queryRaw`SELECT id FROM "Member" WHERE id = ${input.memberId} FOR UPDATE`;

    const member = await tx.member.findUnique({
      where: { id: input.memberId },
      include: { user: { select: { isActive: true } } },
    });
    if (!member) throw new AppError(404, 'Member not found.');
    if (!member.user.isActive) throw new AppError(400, 'This member account is deactivated.');

    const plan = await tx.membershipPlan.findUnique({ where: { id: input.planId } });
    if (!plan) throw new AppError(404, 'Membership plan not found.');
    if (!plan.isActive) throw new AppError(400, 'This membership plan is no longer available.');

    await syncMembershipStatuses(tx);

    const latest = await tx.membership.aggregate({
      where: { memberId: input.memberId, status: { in: ['ACTIVE', 'PENDING'] } },
      _max: { endDate: true },
    });

    const now = new Date();
    const startDate = calculateMembershipStart(now, latest._max.endDate, input.startDate);
    const endDate = calculateMembershipEnd(startDate, plan.durationDays);

    const membership = await tx.membership.create({
      data: {
        memberId: input.memberId,
        planId: plan.id,
        startDate,
        endDate,
        price: plan.price,
        status: initialMembershipStatus(startDate, now),
        renewedFromId: input.renewedFromId,
      },
    });

    // Optional first payment is saved in the SAME transaction: if the payment is rejected
    // (e.g. amount too high) the membership is rolled back too.
    const payment = input.payment
      ? await createPaymentRecord(tx, {
          memberId: input.memberId,
          membershipId: membership.id,
          amount: input.payment.amount,
          method: input.payment.method,
          notes: input.payment.notes,
          actorId: input.actor.id,
        })
      : null;

    await logActivity(tx, {
      actorId: input.actor.id,
      action: input.renewedFromId ? 'MEMBERSHIP_RENEWED' : 'MEMBERSHIP_ASSIGNED',
      entity: 'Membership',
      entityId: membership.id,
      details: `${plan.name} for member #${input.memberId}, ${startDate.toISOString().slice(0, 10)} to ${endDate.toISOString().slice(0, 10)}`,
    });

    return { membership, payment };
  });
}

export async function renewMembership(
  membershipId: number,
  input: RenewMembershipInput,
  actor: AuthUser,
) {
  const previous = await prisma.membership.findUnique({ where: { id: membershipId } });
  if (!previous) throw new AppError(404, 'Membership not found.');
  if (previous.status === 'CANCELLED') throw new AppError(400, 'A cancelled membership cannot be renewed.');

  return assignMembership({
    memberId: previous.memberId,
    planId: input.planId ?? previous.planId,
    payment: input.payment,
    renewedFromId: previous.id,
    actor,
  });
}

export async function cancelMembership(membershipId: number, actor: AuthUser) {
  const membership = await prisma.membership.findUnique({ where: { id: membershipId } });
  if (!membership) throw new AppError(404, 'Membership not found.');
  if (membership.status === 'CANCELLED' || membership.status === 'EXPIRED') {
    throw new AppError(409, `A ${membership.status.toLowerCase()} membership cannot be cancelled.`);
  }
  return prisma.$transaction(async (tx) => {
    const updated = await tx.membership.update({ where: { id: membershipId }, data: { status: 'CANCELLED' } });
    await logActivity(tx, {
      actorId: actor.id,
      action: 'MEMBERSHIP_CANCELLED',
      entity: 'Membership',
      entityId: membershipId,
      details: `Cancelled membership for member #${membership.memberId}`,
    });
    return updated;
  });
}

export async function listMemberships(query: ListMembershipsQuery) {
  await syncMembershipStatuses();
  const where: Prisma.MembershipWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.memberId) where.memberId = query.memberId;

  const [items, total] = await prisma.$transaction([
    prisma.membership.findMany({
      where,
      include: membershipInclude,
      orderBy: { startDate: 'desc' },
      ...getPagination(query),
    }),
    prisma.membership.count({ where }),
  ]);
  return { items: items.map(withBalance), meta: buildPageMeta(query, total) };
}

export async function listMemberMemberships(memberId: number) {
  await syncMembershipStatuses();
  const items = await prisma.membership.findMany({
    where: { memberId },
    include: membershipInclude,
    orderBy: { startDate: 'desc' },
  });
  return items.map(withBalance);
}

export async function listExpiringMemberships(days: number) {
  await syncMembershipStatuses();
  const now = new Date();
  const items = await prisma.membership.findMany({
    where: { status: 'ACTIVE', endDate: { gte: now, lte: addDays(now, days) } },
    include: membershipInclude,
    orderBy: { endDate: 'asc' },
  });
  return items.map(withBalance);
}
