import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import { buildPageMeta, getPagination } from '../utils/pagination';

interface NewNotification {
  userId: number;
  title: string;
  message: string;
  type?: string;
}

export function createNotification(client: Prisma.TransactionClient, data: NewNotification) {
  return client.notification.create({ data });
}

// Every query below filters by userId, so one user can never read another user's notifications.
export async function listNotifications(
  userId: number,
  query: { page: number; pageSize: number; unread?: 'true' | 'false' },
) {
  const where: Prisma.NotificationWhereInput = { userId };
  if (query.unread === 'true') where.isRead = false;
  const [items, total] = await prisma.$transaction([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      ...getPagination(query),
    }),
    prisma.notification.count({ where }),
  ]);
  return { items, meta: buildPageMeta(query, total) };
}

export function countUnread(userId: number) {
  return prisma.notification.count({ where: { userId, isRead: false } });
}

export async function markNotificationRead(userId: number, notificationId: number) {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId }, // ownership check lives in the WHERE clause
    data: { isRead: true },
  });
  if (result.count === 0) throw new AppError(404, 'Notification not found.');
}

export async function markAllRead(userId: number) {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
  return result.count;
}
