import type { Request, Response } from 'express';
import * as dashboardService from '../services/dashboardService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const summary = asyncHandler(async (req: Request, res: Response) => {
  const { from, to } = req.query as { from?: string; to?: string };
  sendSuccess(res, await dashboardService.getSummary(req.user!, from, to));
});

export const charts = asyncHandler(async (req: Request, res: Response) => {
  const { from, to } = req.query as { from?: string; to?: string };
  sendSuccess(res, await dashboardService.getCharts(req.user!, from, to));
});
