import type { Request, Response } from 'express';
import * as activityLogService from '../services/activityLogService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await activityLogService.listActivityLogs(req.query as never);
  sendSuccess(res, items, 200, meta);
});
