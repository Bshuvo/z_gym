import { randomUUID } from 'crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { safeUserSelect } from '../models/selects';
import type { AuthUser } from '../types/express';
import { logActivity } from '../utils/activityLog';
import { AppError } from '../utils/AppError';
import { buildPageMeta, getPagination } from '../utils/pagination';
import { hashPassword } from '../utils/password';
import type { CreateMemberInput, ListMembersQuery, UpdateMemberInput } from '../validators/member.validators';
import { syncMembershipStatuses } from './membershipService';

// What we show about a member's most recent subscription in lists.
const currentMembershipSelect = {
  where: { status: { in: ['ACTIVE', 'PENDING'] as ('ACTIVE' | 'PENDING')[] } },
  orderBy: { endDate: 'desc' as const },
  take: 1,
  select: { id: true, status: true, startDate: true, endDate: true, plan: { select: { name: true } } },
};

export async function createMember(input: CreateMemberInput, actor: AuthUser) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new AppError(409, 'A user with this email already exists.');

  const passwordHash = await hashPassword(input.password);

  // One transaction: User + Member + activity log are created together or not at all.
  return prisma.$transaction(async (tx) => {
    const member = await tx.member.create({
      data: {
        qrCode: `ZG-${randomUUID()}`,
        dateOfBirth: input.dateOfBirth,
        gender: input.gender,
        address: input.address,
        emergencyContact: input.emergencyContact,
        user: {
          create: {
            email: input.email,
            passwordHash,
            firstName: input.firstName,
            lastName: input.lastName,
            phone: input.phone,
            role: 'MEMBER', // role is fixed here - never taken from the request body
          },
        },
      },
      include: { user: { select: safeUserSelect } },
    });
    await logActivity(tx, {
      actorId: actor.id,
      action: 'MEMBER_CREATED',
      entity: 'Member',
      entityId: member.id,
      details: `Registered member ${input.email}`,
    });
    return member;
  });
}

export async function listMembers(query: ListMembersQuery) {
  await syncMembershipStatuses();

  const and: Prisma.MemberWhereInput[] = [];

  // "john smith" -> every word must match the first name, last name or email.
  for (const term of (query.search ?? '').split(/\s+/).filter(Boolean)) {
    and.push({
      OR: [
        { user: { firstName: { contains: term, mode: 'insensitive' } } },
        { user: { lastName: { contains: term, mode: 'insensitive' } } },
        { user: { email: { contains: term, mode: 'insensitive' } } },
      ],
    });
  }
  if (query.status) and.push({ user: { isActive: query.status === 'active' } });
  if (query.membershipStatus === 'ACTIVE') {
    and.push({ memberships: { some: { status: 'ACTIVE' } } });
  } else if (query.membershipStatus === 'EXPIRED') {
    and.push({ memberships: { some: {} } }, { memberships: { none: { status: 'ACTIVE' } } });
  } else if (query.membershipStatus === 'NONE') {
    and.push({ memberships: { none: {} } });
  }
  const where: Prisma.MemberWhereInput = and.length ? { AND: and } : {};

  const [items, total] = await prisma.$transaction([
    prisma.member.findMany({
      where,
      include: {
        user: { select: safeUserSelect },
        memberships: currentMembershipSelect,
      },
      orderBy: { createdAt: 'desc' },
      ...getPagination(query),
    }),
    prisma.member.count({ where }),
  ]);
  return { items, meta: buildPageMeta(query, total) };
}

// Who may look at a member's profile?
//  - admin / receptionist: everyone
//  - member: only their own profile (stops "change the ID in the URL" attacks)
//  - trainer: only members who booked them or have a workout plan from them
export async function assertCanViewMember(viewer: AuthUser, memberId: number) {
  if (viewer.role === 'ADMIN' || viewer.role === 'RECEPTIONIST') return;
  if (viewer.role === 'MEMBER' && viewer.memberId === memberId) return;
  if (viewer.role === 'TRAINER' && viewer.trainerId) {
    const related = await prisma.member.findFirst({
      where: {
        id: memberId,
        OR: [
          { bookings: { some: { trainerId: viewer.trainerId } } },
          { workoutPlans: { some: { trainerId: viewer.trainerId } } },
        ],
      },
      select: { id: true },
    });
    if (related) return;
  }
  throw new AppError(403, 'You do not have access to this member.');
}

export async function getMember(memberId: number, viewer: AuthUser) {
  await assertCanViewMember(viewer, memberId);
  await syncMembershipStatuses();

  const member = await prisma.member.findUnique({
    where: { id: memberId },
    include: { user: { select: safeUserSelect }, memberships: currentMembershipSelect },
  });
  if (!member) throw new AppError(404, 'Member not found.');

  // The QR value works like a key card, so trainers do not get to see it.
  if (viewer.role === 'TRAINER') {
    const { qrCode: _qrCode, ...withoutQr } = member;
    return withoutQr;
  }
  return member;
}

export async function updateMember(memberId: number, input: UpdateMemberInput, actor: AuthUser) {
  const member = await prisma.member.findUnique({ where: { id: memberId } });
  if (!member) throw new AppError(404, 'Member not found.');

  return prisma.$transaction(async (tx) => {
    const updated = await tx.member.update({
      where: { id: memberId },
      data: {
        dateOfBirth: input.dateOfBirth,
        gender: input.gender,
        address: input.address,
        emergencyContact: input.emergencyContact,
        user: { update: { firstName: input.firstName, lastName: input.lastName, phone: input.phone } },
      },
      include: { user: { select: safeUserSelect } },
    });
    await logActivity(tx, {
      actorId: actor.id,
      action: 'MEMBER_UPDATED',
      entity: 'Member',
      entityId: memberId,
      details: 'Member profile updated',
    });
    return updated;
  });
}

// "Deactivate" never deletes anything: payments, memberships and attendance stay in the database.
export async function setMemberActive(memberId: number, isActive: boolean, actor: AuthUser) {
  const member = await prisma.member.findUnique({ where: { id: memberId } });
  if (!member) throw new AppError(404, 'Member not found.');

  return prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: member.userId }, data: { isActive } });
    await logActivity(tx, {
      actorId: actor.id,
      action: isActive ? 'MEMBER_REACTIVATED' : 'MEMBER_DEACTIVATED',
      entity: 'Member',
      entityId: memberId,
      details: isActive ? 'Member account reactivated' : 'Member account deactivated',
    });
    return tx.member.findUniqueOrThrow({
      where: { id: memberId },
      include: { user: { select: safeUserSelect } },
    });
  });
}

export async function getMemberQr(memberId: number, viewer: AuthUser) {
  if (viewer.role === 'TRAINER') throw new AppError(403, 'You do not have access to this member.');
  await assertCanViewMember(viewer, memberId);
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    select: { id: true, qrCode: true, user: { select: { firstName: true, lastName: true } } },
  });
  if (!member) throw new AppError(404, 'Member not found.');
  return member;
}
