// Rule-based retention checks. No AI: plain database queries + the pure rules in utils/retentionRules.ts
import type { AlertType, Prisma } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import type { AuthUser } from '../types/express';
import { logActivity } from '../utils/activityLog';
import { AppError } from '../utils/AppError';
import { addDays } from '../utils/dates';
import { buildPageMeta, getPagination } from '../utils/pagination';
import { hasAttendanceDrop, isExpiringSoon, isInactive } from '../utils/retentionRules';
import { createNotification } from './notificationService';
import { syncMembershipStatuses } from './membershipService';

export interface RetentionRunSummary {
  inactivity: number;
  expiringSoon: number;
  attendanceDrop: number;
}

interface NewAlert {
  memberId: number;
  type: AlertType;
  message: string;
  // When set, the member also receives a notification about this alert.
  notifyUserId?: number;
  notificationTitle?: string;
}

// Creates the alert ONLY if the member has no OPEN alert of the same type (no duplicates).
// The member row is locked first, so two overlapping runs (cron + manual) cannot both insert.
async function createAlertIfNone(alert: NewAlert): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Member" WHERE id = ${alert.memberId} FOR UPDATE`;

    const existing = await tx.retentionAlert.findFirst({
      where: { memberId: alert.memberId, type: alert.type, status: 'OPEN' },
      select: { id: true },
    });
    if (existing) return false;

    await tx.retentionAlert.create({
      data: { memberId: alert.memberId, type: alert.type, message: alert.message },
    });
    if (alert.notifyUserId) {
      await createNotification(tx, {
        userId: alert.notifyUserId,
        title: alert.notificationTitle ?? 'Z Gym reminder',
        message: alert.message,
        type: alert.type,
      });
    }
    return true;
  });
}

async function checkInactivity(now: Date): Promise<number> {
  let created = 0;
  // Only members with a currently valid membership are worth chasing.
  const members = await prisma.member.findMany({
    where: {
      user: { isActive: true },
      memberships: { some: { status: 'ACTIVE', startDate: { lte: now }, endDate: { gte: now } } },
    },
    select: {
      id: true,
      userId: true,
      joinedAt: true,
      user: { select: { firstName: true, lastName: true } },
      attendances: { orderBy: { checkInAt: 'desc' }, take: 1, select: { checkInAt: true } },
      memberships: { where: { status: 'ACTIVE' }, orderBy: { startDate: 'asc' }, take: 1, select: { startDate: true } },
    },
  });

  for (const member of members) {
    const lastVisit = member.attendances[0]?.checkInAt;
    // Never visited? Count from the later of "joined" and "membership started".
    const membershipStart = member.memberships[0]?.startDate ?? member.joinedAt;
    const baseline = lastVisit ?? (membershipStart > member.joinedAt ? membershipStart : member.joinedAt);

    if (isInactive(baseline, now, env.INACTIVITY_DAYS)) {
      const name = `${member.user.firstName} ${member.user.lastName}`;
      const wasCreated = await createAlertIfNone({
        memberId: member.id,
        type: 'INACTIVITY',
        message: `${name} has not visited the gym for ${env.INACTIVITY_DAYS}+ days.`,
        notifyUserId: member.userId,
        notificationTitle: 'We miss you at Z Gym',
      });
      if (wasCreated) created += 1;
    }
  }
  return created;
}

async function checkExpiringMemberships(now: Date): Promise<number> {
  let created = 0;
  const expiring = await prisma.membership.findMany({
    where: {
      status: 'ACTIVE',
      endDate: { gte: now, lte: addDays(now, env.EXPIRY_WARNING_DAYS) },
      member: { user: { isActive: true } },
    },
    select: {
      id: true,
      memberId: true,
      endDate: true,
      member: { select: { userId: true, user: { select: { firstName: true, lastName: true } } } },
    },
  });

  for (const membership of expiring) {
    if (!isExpiringSoon(membership.endDate, now, env.EXPIRY_WARNING_DAYS)) continue;

    // Skip members who already renewed (a later subscription starts when this one ends).
    const renewal = await prisma.membership.findFirst({
      where: {
        memberId: membership.memberId,
        status: { in: ['ACTIVE', 'PENDING'] },
        startDate: { gte: membership.endDate },
      },
      select: { id: true },
    });
    if (renewal) continue;

    const name = `${membership.member.user.firstName} ${membership.member.user.lastName}`;
    const wasCreated = await createAlertIfNone({
      memberId: membership.memberId,
      type: 'EXPIRING_SOON',
      message: `${name}'s membership ends on ${membership.endDate.toISOString().slice(0, 10)}.`,
      notifyUserId: membership.member.userId,
      notificationTitle: 'Your membership is about to expire',
    });
    if (wasCreated) created += 1;
  }
  return created;
}

async function checkAttendanceDrop(now: Date): Promise<number> {
  let created = 0;
  const windowDays = env.ATTENDANCE_DROP_WINDOW_DAYS;
  const currentStart = addDays(now, -windowDays);
  const previousStart = addDays(now, -2 * windowDays);

  const [currentCounts, previousCounts] = await Promise.all([
    prisma.attendance.groupBy({ by: ['memberId'], where: { checkInAt: { gte: currentStart } }, _count: { _all: true } }),
    prisma.attendance.groupBy({
      by: ['memberId'],
      where: { checkInAt: { gte: previousStart, lt: currentStart } },
      _count: { _all: true },
    }),
  ]);
  const currentByMember = new Map(currentCounts.map((row) => [row.memberId, row._count._all]));

  const candidates = previousCounts.filter((row) =>
    hasAttendanceDrop(
      row._count._all,
      currentByMember.get(row.memberId) ?? 0,
      env.ATTENDANCE_DROP_PERCENT,
      env.ATTENDANCE_DROP_MIN_VISITS,
    ),
  );
  if (candidates.length === 0) return 0;

  const activeMembers = await prisma.member.findMany({
    where: { id: { in: candidates.map((row) => row.memberId) }, user: { isActive: true } },
    select: { id: true, user: { select: { firstName: true, lastName: true } } },
  });

  for (const member of activeMembers) {
    const previous = previousCounts.find((row) => row.memberId === member.id)?._count._all ?? 0;
    const current = currentByMember.get(member.id) ?? 0;
    const wasCreated = await createAlertIfNone({
      memberId: member.id,
      type: 'ATTENDANCE_DROP',
      message: `${member.user.firstName} ${member.user.lastName} visited ${current} time(s) in the last ${windowDays} days, down from ${previous}.`,
      // staff-only alert: no notification for the member
    });
    if (wasCreated) created += 1;
  }
  return created;
}

export async function runRetentionChecks(): Promise<RetentionRunSummary> {
  await syncMembershipStatuses();
  const now = new Date();
  const inactivity = await checkInactivity(now);
  const expiringSoon = await checkExpiringMemberships(now);
  const attendanceDrop = await checkAttendanceDrop(now);
  return { inactivity, expiringSoon, attendanceDrop };
}

export async function listAlerts(query: {
  page: number;
  pageSize: number;
  status?: 'OPEN' | 'RESOLVED';
  type?: AlertType;
}) {
  const where: Prisma.RetentionAlertWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.type) where.type = query.type;
  const [items, total] = await prisma.$transaction([
    prisma.retentionAlert.findMany({
      where,
      include: { member: { select: { id: true, user: { select: { firstName: true, lastName: true, email: true } } } } },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      ...getPagination(query),
    }),
    prisma.retentionAlert.count({ where }),
  ]);
  return { items, meta: buildPageMeta(query, total) };
}

export async function resolveAlert(alertId: number, actor: AuthUser) {
  const alert = await prisma.retentionAlert.findUnique({ where: { id: alertId } });
  if (!alert) throw new AppError(404, 'Alert not found.');
  if (alert.status === 'RESOLVED') throw new AppError(409, 'This alert is already resolved.');
  return prisma.$transaction(async (tx) => {
    const updated = await tx.retentionAlert.update({
      where: { id: alertId },
      data: { status: 'RESOLVED', resolvedAt: new Date(), resolvedById: actor.id },
    });
    await logActivity(tx, {
      actorId: actor.id,
      action: 'ALERT_RESOLVED',
      entity: 'RetentionAlert',
      entityId: alertId,
      details: `Resolved ${alert.type} alert for member #${alert.memberId}`,
    });
    return updated;
  });
}
