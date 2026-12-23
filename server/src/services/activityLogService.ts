import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { buildPageMeta, getPagination } from '../utils/pagination';

export async function listActivityLogs(query: { page: number; pageSize: number; action?: string; entity?: string }) {
  const where: Prisma.ActivityLogWhereInput = {};
  if (query.action) where.action = { contains: query.action, mode: 'insensitive' };
  if (query.entity) where.entity = query.entity;
  const [items, total] = await prisma.$transaction([
    prisma.activityLog.findMany({
      where,
      include: { actor: { select: { firstName: true, lastName: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      ...getPagination(query),
    }),
    prisma.activityLog.count({ where }),
  ]);
  return { items, meta: buildPageMeta(query, total) };
}
