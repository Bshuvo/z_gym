import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { safeUserSelect } from '../models/selects';
import type { AuthUser } from '../types/express';
import { AppError } from '../utils/AppError';
import { gymDate } from '../utils/dates';
import { buildPageMeta, getPagination } from '../utils/pagination';
import { isUniqueViolation } from '../utils/prismaErrors';
import type { ListAttendanceQuery } from '../validators/attendance.validators';
import { syncMembershipStatuses } from './membershipService';

const attendanceInclude = {
  member: { select: { id: true, user: { select: { firstName: true, lastName: true, email: true } } } },
} satisfies Prisma.AttendanceInclude;

// Decides - on the SERVER - whether a QR value may enter the gym right now.
// The frontend only displays the answer; it never decides.
export async function evaluateEligibility(qrCode: string) {
  const member = await prisma.member.findUnique({
    where: { qrCode },
    include: { user: { select: safeUserSelect } },
  });
  if (!member) throw new AppError(404, 'No member found for this QR value.');

  const publicMember = {
    id: member.id,
    firstName: member.user.firstName,
    lastName: member.user.lastName,
    email: member.user.email,
  };

  if (!member.user.isActive) {
    return { eligible: false, alreadyCheckedIn: false, reason: 'This member account is deactivated.', member: publicMember };
  }

  await syncMembershipStatuses();
  const now = new Date();
  const membership = await prisma.membership.findFirst({
    where: { memberId: member.id, status: 'ACTIVE', startDate: { lte: now }, endDate: { gte: now } },
    orderBy: { endDate: 'desc' },
    include: { plan: { select: { name: true } } },
  });
  if (!membership) {
    return { eligible: false, alreadyCheckedIn: false, reason: 'No active membership. Please renew first.', member: publicMember };
  }

  // Duplicate rule: ONE check-in per member per gym-local calendar day.
  const existing = await prisma.attendance.findUnique({
    where: { memberId_attendanceDate: { memberId: member.id, attendanceDate: gymDate(now) } },
  });
  if (existing) {
    return {
      eligible: false,
      alreadyCheckedIn: true,
      reason: `Already checked in today at ${existing.checkInAt.toISOString()}.`,
      member: publicMember,
      attendance: existing,
    };
  }

  return {
    eligible: true,
    alreadyCheckedIn: false,
    reason: null,
    member: publicMember,
    membership: { id: membership.id, planName: membership.plan.name, endDate: membership.endDate },
  };
}

export async function checkIn(qrCode: string) {
  const result = await evaluateEligibility(qrCode);
  if (!result.eligible) throw new AppError(result.alreadyCheckedIn ? 409 : 403, result.reason ?? 'Not allowed.');

  const now = new Date();
  try {
    const attendance = await prisma.attendance.create({
      data: { memberId: result.member.id, checkInAt: now, attendanceDate: gymDate(now) },
      include: attendanceInclude,
    });
    return attendance;
  } catch (error) {
    // Two scanners at the same instant: the database unique constraint is the final guard.
    if (isUniqueViolation(error)) throw new AppError(409, 'This member has already checked in today.');
    throw error;
  }
}

export async function checkOut(attendanceId: number) {
  const attendance = await prisma.attendance.findUnique({ where: { id: attendanceId } });
  if (!attendance) throw new AppError(404, 'Attendance record not found.');
  if (attendance.checkOutAt) throw new AppError(409, 'This member has already checked out.');
  return prisma.attendance.update({
    where: { id: attendanceId },
    data: { checkOutAt: new Date() },
    include: attendanceInclude,
  });
}

export async function listAttendance(query: ListAttendanceQuery) {
  const and: Prisma.AttendanceWhereInput[] = [];
  if (query.date) and.push({ attendanceDate: new Date(`${query.date}T00:00:00.000Z`) });
  if (query.memberId) and.push({ memberId: query.memberId });
  for (const term of (query.search ?? '').split(/\s+/).filter(Boolean)) {
    and.push({
      member: {
        OR: [
          { user: { firstName: { contains: term, mode: 'insensitive' } } },
          { user: { lastName: { contains: term, mode: 'insensitive' } } },
          { user: { email: { contains: term, mode: 'insensitive' } } },
        ],
      },
    });
  }
  const where: Prisma.AttendanceWhereInput = and.length ? { AND: and } : {};

  const [items, total] = await prisma.$transaction([
    prisma.attendance.findMany({
      where,
      include: attendanceInclude,
      orderBy: { checkInAt: 'desc' },
      ...getPagination(query),
    }),
    prisma.attendance.count({ where }),
  ]);
  return { items, meta: buildPageMeta(query, total) };
}

export async function listMemberAttendance(memberId: number, query: { page: number; pageSize: number }) {
  const where: Prisma.AttendanceWhereInput = { memberId };
  const [items, total] = await prisma.$transaction([
    prisma.attendance.findMany({
      where,
      include: attendanceInclude,
      orderBy: { checkInAt: 'desc' },
      ...getPagination(query),
    }),
    prisma.attendance.count({ where }),
  ]);
  return { items, meta: buildPageMeta(query, total) };
}

// Members may only read their own history; staff may read anyone's.
export function assertCanViewAttendance(viewer: AuthUser, memberId: number) {
  const isStaff = viewer.role === 'ADMIN' || viewer.role === 'RECEPTIONIST';
  if (isStaff) return;
  if (viewer.role === 'MEMBER' && viewer.memberId === memberId) return;
  throw new AppError(403, 'You do not have access to this attendance history.');
}
