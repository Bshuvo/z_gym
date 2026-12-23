// Admin-only account management: staff accounts, role changes, activation.
import type { Prisma, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { safeUserSelect } from '../models/selects';
import type { AuthUser } from '../types/express';
import { logActivity } from '../utils/activityLog';
import { AppError } from '../utils/AppError';
import { buildPageMeta, getPagination } from '../utils/pagination';
import { hashPassword } from '../utils/password';

export async function listUsers(query: {
  page: number;
  pageSize: number;
  search?: string;
  role?: Role;
}) {
  const where: Prisma.UserWhereInput = {};
  if (query.role) where.role = query.role;
  if (query.search) {
    where.OR = [
      { firstName: { contains: query.search, mode: 'insensitive' } },
      { lastName: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
    ];
  }
  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: safeUserSelect,
      orderBy: { createdAt: 'desc' },
      ...getPagination(query),
    }),
    prisma.user.count({ where }),
  ]);
  return { items, meta: buildPageMeta(query, total) };
}

export async function createStaffUser(
  input: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phone?: string;
    role: 'ADMIN' | 'RECEPTIONIST';
  },
  actor: AuthUser,
) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new AppError(409, 'A user with this email already exists.');

  const passwordHash = await hashPassword(input.password);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
        role: input.role,
      },
      select: safeUserSelect,
    });
    await logActivity(tx, {
      actorId: actor.id,
      action: 'USER_CREATED',
      entity: 'User',
      entityId: user.id,
      details: `Created ${input.role.toLowerCase()} account ${user.email}`,
    });
    return user;
  });
}

// Only ADMIN <-> RECEPTIONIST changes are allowed. Member and trainer accounts are tied to a
// Member/Trainer profile row, so changing their role would leave broken data.
export async function changeUserRole(userId: number, role: 'ADMIN' | 'RECEPTIONIST', actor: AuthUser) {
  if (userId === actor.id) throw new AppError(400, 'You cannot change your own role.');
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) throw new AppError(404, 'User not found.');
  if (target.role === 'MEMBER' || target.role === 'TRAINER') {
    throw new AppError(400, 'Member and trainer accounts are tied to their profile and cannot change role.');
  }
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id: userId }, data: { role }, select: safeUserSelect });
    await logActivity(tx, {
      actorId: actor.id,
      action: 'USER_ROLE_CHANGED',
      entity: 'User',
      entityId: userId,
      details: `Role changed from ${target.role} to ${role}`,
    });
    return user;
  });
}

export async function setUserActive(userId: number, isActive: boolean, actor: AuthUser) {
  if (userId === actor.id) throw new AppError(400, 'You cannot change your own account status.');
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) throw new AppError(404, 'User not found.');
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id: userId }, data: { isActive }, select: safeUserSelect });
    await logActivity(tx, {
      actorId: actor.id,
      action: isActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
      entity: 'User',
      entityId: userId,
      details: `${isActive ? 'Reactivated' : 'Deactivated'} account ${target.email}`,
    });
    return user;
  });
}
