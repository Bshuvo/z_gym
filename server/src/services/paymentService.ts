import type { PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthUser } from '../types/express';
import { logActivity } from '../utils/activityLog';
import { AppError } from '../utils/AppError';
import { parseDateRange } from '../utils/dates';
import { roundMoney } from '../utils/membershipRules';
import { buildPageMeta, getPagination } from '../utils/pagination';
import { generateReceiptReference } from '../utils/receipt';
import type { CreatePaymentInput, ListPaymentsQuery } from '../validators/payment.validators';

const paymentInclude = {
  member: { select: { id: true, user: { select: { firstName: true, lastName: true, email: true } } } },
  membership: {
    select: { id: true, startDate: true, endDate: true, price: true, plan: { select: { name: true } } },
  },
  recordedBy: { select: { firstName: true, lastName: true } },
} satisfies Prisma.PaymentInclude;

interface PaymentRecordInput {
  memberId: number;
  membershipId?: number;
  amount: number;
  method: PaymentMethod;
  status?: PaymentStatus;
  notes?: string;
  actorId: number;
}

// Used both by "record payment" and by "assign membership + pay" - always inside a transaction.
export async function createPaymentRecord(tx: Prisma.TransactionClient, input: PaymentRecordInput) {
  const status = input.status ?? 'PAID';

  const member = await tx.member.findUnique({ where: { id: input.memberId } });
  if (!member) throw new AppError(404, 'Member not found.');

  if (input.membershipId) {
    const membership = await tx.membership.findUnique({
      where: { id: input.membershipId },
      include: { payments: { where: { status: 'PAID' }, select: { amount: true } } },
    });
    if (!membership || membership.memberId !== input.memberId) {
      throw new AppError(400, 'This membership does not belong to the selected member.');
    }
    if (status === 'PAID') {
      // Business rule: never collect more than the membership costs.
      const alreadyPaid = membership.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const outstanding = roundMoney(Number(membership.price) - alreadyPaid);
      if (roundMoney(input.amount) > outstanding) {
        throw new AppError(400, `Amount exceeds the outstanding balance (${outstanding.toFixed(2)}).`);
      }
    }
  }

  const payment = await tx.payment.create({
    data: {
      memberId: input.memberId,
      membershipId: input.membershipId,
      amount: input.amount,
      method: input.method,
      status,
      notes: input.notes,
      receiptReference: generateReceiptReference(), // unique in the database too
      recordedById: input.actorId,
    },
    include: paymentInclude,
  });

  await logActivity(tx, {
    actorId: input.actorId,
    action: 'PAYMENT_RECORDED',
    entity: 'Payment',
    entityId: payment.id,
    details: `Recorded ${status} ${input.method} payment ${payment.receiptReference}`,
  });
  return payment;
}

export function recordPayment(input: CreatePaymentInput, actor: AuthUser) {
  return prisma.$transaction((tx) => createPaymentRecord(tx, { ...input, actorId: actor.id }));
}

export async function listPayments(query: ListPaymentsQuery) {
  const where: Prisma.PaymentWhereInput = {};
  if (query.memberId) where.memberId = query.memberId;
  if (query.status) where.status = query.status;
  if (query.method) where.method = query.method;
  if (query.search) where.receiptReference = { contains: query.search, mode: 'insensitive' };
  if (query.from || query.to) {
    const { start, end } = parseDateRange(query.from, query.to, 3650);
    where.paidAt = { gte: start, lte: end };
  }

  const [items, total, collected] = await prisma.$transaction([
    prisma.payment.findMany({
      where,
      include: paymentInclude,
      orderBy: { paidAt: 'desc' },
      ...getPagination(query),
    }),
    prisma.payment.count({ where }),
    // Revenue counts ONLY successfully paid payments, whatever status filter is active.
    prisma.payment.aggregate({ where: { ...where, status: 'PAID' }, _sum: { amount: true } }),
  ]);
  return {
    items,
    meta: { ...buildPageMeta(query, total), collected: Number(collected._sum.amount ?? 0) },
  };
}

export async function listMemberPayments(memberId: number, query: { page: number; pageSize: number }) {
  const where: Prisma.PaymentWhereInput = { memberId };
  const [items, total] = await prisma.$transaction([
    prisma.payment.findMany({
      where,
      include: paymentInclude,
      orderBy: { paidAt: 'desc' },
      ...getPagination(query),
    }),
    prisma.payment.count({ where }),
  ]);
  return { items, meta: buildPageMeta(query, total) };
}

export async function getPayment(id: number, viewer: AuthUser) {
  const payment = await prisma.payment.findUnique({ where: { id }, include: paymentInclude });
  if (!payment) throw new AppError(404, 'Payment not found.');
  const isStaff = viewer.role === 'ADMIN' || viewer.role === 'RECEPTIONIST';
  if (!isStaff && !(viewer.role === 'MEMBER' && viewer.memberId === payment.memberId)) {
    throw new AppError(403, 'You do not have access to this payment.');
  }
  return payment;
}

// A receipt is a read-only, print-friendly view of one payment.
export async function getReceipt(id: number, viewer: AuthUser) {
  const payment = await getPayment(id, viewer);
  return {
    gymName: 'Z Gym',
    receiptReference: payment.receiptReference,
    paidAt: payment.paidAt,
    amount: payment.amount,
    method: payment.method,
    status: payment.status,
    notes: payment.notes,
    member: {
      id: payment.member.id,
      name: `${payment.member.user.firstName} ${payment.member.user.lastName}`,
      email: payment.member.user.email,
    },
    membership: payment.membership
      ? {
          planName: payment.membership.plan.name,
          startDate: payment.membership.startDate,
          endDate: payment.membership.endDate,
          price: payment.membership.price,
        }
      : null,
    receivedBy: payment.recordedBy
      ? `${payment.recordedBy.firstName} ${payment.recordedBy.lastName}`
      : null,
  };
}

export async function updatePaymentStatus(id: number, status: PaymentStatus, actor: AuthUser) {
  const payment = await prisma.payment.findUnique({ where: { id } });
  if (!payment) throw new AppError(404, 'Payment not found.');
  return prisma.$transaction(async (tx) => {
    const updated = await tx.payment.update({
      where: { id },
      data: { status },
      include: paymentInclude,
    });
    await logActivity(tx, {
      actorId: actor.id,
      action: 'PAYMENT_STATUS_CHANGED',
      entity: 'Payment',
      entityId: id,
      details: `Payment ${payment.receiptReference} changed from ${payment.status} to ${status}`,
    });
    return updated;
  });
}
