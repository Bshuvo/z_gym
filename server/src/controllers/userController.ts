import type { Request, Response } from 'express';
import * as userService from '../services/userService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await userService.listUsers(req.query as never);
  sendSuccess(res, items, 200, meta);
});

export const createStaff = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await userService.createStaffUser(req.body, req.user!), 201);
});

export const changeRole = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await userService.changeUserRole(Number(req.params.id), req.body.role, req.user!));
});

export const setActive = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await userService.setUserActive(Number(req.params.id), req.body.isActive, req.user!));
});
