import type { Request, Response } from 'express';
import * as notificationService from '../services/notificationService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await notificationService.listNotifications(req.user!.id, req.query as never);
  sendSuccess(res, items, 200, meta);
});

export const unreadCount = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, { count: await notificationService.countUnread(req.user!.id) });
});

export const markRead = asyncHandler(async (req: Request, res: Response) => {
  await notificationService.markNotificationRead(req.user!.id, Number(req.params.id));
  sendSuccess(res, { message: 'Marked as read.' });
});

export const markAllRead = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, { updated: await notificationService.markAllRead(req.user!.id) });
});
