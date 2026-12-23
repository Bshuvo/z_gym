import type { Request, Response } from 'express';
import * as membershipService from '../services/membershipService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const assign = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await membershipService.assignMembership({ ...req.body, actor: req.user! }), 201);
});

export const renew = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await membershipService.renewMembership(Number(req.params.id), req.body, req.user!), 201);
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await membershipService.cancelMembership(Number(req.params.id), req.user!));
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await membershipService.listMemberships(req.query as never);
  sendSuccess(res, items, 200, meta);
});

export const expiring = asyncHandler(async (req: Request, res: Response) => {
  const { days } = req.query as unknown as { days: number };
  sendSuccess(res, await membershipService.listExpiringMemberships(days));
});
