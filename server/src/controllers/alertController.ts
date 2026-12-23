import type { Request, Response } from 'express';
import * as retentionService from '../services/retentionService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await retentionService.listAlerts(req.query as never);
  sendSuccess(res, items, 200, meta);
});

export const resolve = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await retentionService.resolveAlert(Number(req.params.id), req.user!));
});

// POST /api/alerts/run - run the checks now (the same code the cron job runs)
export const runNow = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, await retentionService.runRetentionChecks());
});
