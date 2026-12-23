import type { Request, Response } from 'express';
import * as planService from '../services/planService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const list = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await planService.listPlans(req.user!.role));
});
export const create = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await planService.createPlan(req.body, req.user!), 201);
});
export const update = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await planService.updatePlan(Number(req.params.id), req.body, req.user!));
});
