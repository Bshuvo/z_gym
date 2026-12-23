// Dashboard numbers. Every figure comes from a real database query (count / aggregate / groupBy).
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import type { AuthUser } from '../types/express';
import { addDays, endOfGymDay, formatGymDay, gymDate, listGymDays, parseDateRange } from '../utils/dates';
import { syncMembershipStatuses } from './membershipService';

// Receptionists see operations data; only admins see money.
const canSeeFinance = (user: AuthUser) => user.role === 'ADMIN';

export async function getSummary(user: AuthUser, from?: string, to?: string) {
  await syncMembershipStatuses();
  const { start, end } = parseDateRange(from, to);
  const now = new Date();
  const finance = canSeeFinance(user);

  const [
    activeMembers,
    newMembers,
    activeMemberships,
    expiredMemberships,
    expiringSoonCount,
    expiringSoon,
    todayAttendance,
    recentAttendance,
    unresolvedAlerts,
    upcomingBookings,
    revenue,
    recentPayments,
  ] = await Promise.all([
    prisma.member.count({ where: { user: { isActive: true } } }),
    prisma.member.count({ where: { joinedAt: { gte: start, lte: end } } }),
    prisma.membership.count({ where: { status: 'ACTIVE' } }),
    prisma.membership.count({ where: { status: 'EXPIRED' } }),
    prisma.membership.count({
      where: { status: 'ACTIVE', endDate: { gte: now, lte: addDays(now, env.EXPIRY_WARNING_DAYS) } },
    }),
    prisma.membership.findMany({
      where: { status: 'ACTIVE', endDate: { gte: now, lte: addDays(now, env.EXPIRY_WARNING_DAYS) } },
      orderBy: { endDate: 'asc' },
      take: 5,
      select: {
        id: true,
        endDate: true,
        plan: { select: { name: true } },
        member: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
      },
    }),
    prisma.attendance.count({ where: { attendanceDate: gymDate(now) } }),
    prisma.attendance.findMany({
      orderBy: { checkInAt: 'desc' },
      take: 8,
      select: {
        id: true,
        checkInAt: true,
        checkOutAt: true,
        member: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
      },
    }),
    prisma.retentionAlert.count({ where: { status: 'OPEN' } }),
    prisma.trainerBooking.findMany({
      where: { status: { in: ['PENDING', 'CONFIRMED'] }, startTime: { gte: now } },
      orderBy: { startTime: 'asc' },
      take: 5,
      select: {
        id: true,
        startTime: true,
        endTime: true,
        status: true,
        member: { select: { user: { select: { firstName: true, lastName: true } } } },
        trainer: { select: { user: { select: { firstName: true, lastName: true } } } },
      },
    }),
    finance
      ? // Revenue = payments with status PAID only. Failed/cancelled/pending are never counted.
        prisma.payment.aggregate({
          where: { status: 'PAID', paidAt: { gte: start, lte: end } },
          _sum: { amount: true },
          _count: { _all: true },
        })
      : Promise.resolve(null),
    finance
      ? prisma.payment.findMany({
          orderBy: { paidAt: 'desc' },
          take: 5,
          select: {
            id: true,
            amount: true,
            status: true,
            method: true,
            paidAt: true,
            receiptReference: true,
            member: { select: { user: { select: { firstName: true, lastName: true } } } },
          },
        })
      : Promise.resolve(null),
  ]);

  return {
    period: { from: start, to: end },
    activeMembers,
    newMembers,
    activeMemberships,
    expiredMemberships,
    expiringSoonCount,
    expiringSoon,
    todayAttendance,
    recentAttendance,
    unresolvedAlerts,
    upcomingBookings,
    revenue: revenue
      ? { total: Number(revenue._sum.amount ?? 0), paymentCount: revenue._count._all }
      : null,
    recentPayments,
  };
}

// Chart data: one value per gym-local day, with zeros filled in for days with no activity.
export async function getCharts(user: AuthUser, from?: string, to?: string) {
  const { start, end } = parseDateRange(from, to);
  const days = listGymDays(start, end);
  const finance = canSeeFinance(user);

  const [payments, members, attendance, statusCounts] = await Promise.all([
    finance
      ? prisma.payment.findMany({
          where: { status: 'PAID', paidAt: { gte: start, lte: end } },
          select: { amount: true, paidAt: true },
        })
      : Promise.resolve([]),
    prisma.member.findMany({ where: { joinedAt: { gte: start, lte: end } }, select: { joinedAt: true } }),
    prisma.attendance.groupBy({
      by: ['attendanceDate'],
      where: { attendanceDate: { gte: gymDate(start), lte: gymDate(end) } },
      _count: { _all: true },
    }),
    prisma.membership.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);

  const revenueByDay = new Map<string, number>(days.map((day) => [day, 0]));
  for (const payment of payments) {
    const key = formatGymDay(payment.paidAt);
    revenueByDay.set(key, (revenueByDay.get(key) ?? 0) + Number(payment.amount));
  }
  const registrationsByDay = new Map<string, number>(days.map((day) => [day, 0]));
  for (const member of members) {
    const key = formatGymDay(member.joinedAt);
    registrationsByDay.set(key, (registrationsByDay.get(key) ?? 0) + 1);
  }
  const attendanceByDay = new Map<string, number>(days.map((day) => [day, 0]));
  for (const row of attendance) {
    attendanceByDay.set(row.attendanceDate.toISOString().slice(0, 10), row._count._all);
  }

  return {
    revenueByDay: finance
      ? days.map((day) => ({ day, total: Math.round((revenueByDay.get(day) ?? 0) * 100) / 100 }))
      : null,
    registrationsByDay: days.map((day) => ({ day, count: registrationsByDay.get(day) ?? 0 })),
    attendanceByDay: days.map((day) => ({ day, count: attendanceByDay.get(day) ?? 0 })),
    membershipsByStatus: statusCounts.map((row) => ({ status: row.status, count: row._count._all })),
    rangeEnd: endOfGymDay(end),
  };
}
