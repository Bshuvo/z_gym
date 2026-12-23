import type { Request, Response } from 'express';
import * as authService from '../services/authService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { clearAuthCookie, setAuthCookie } from '../utils/cookies';

// POST /api/auth/login
export const login = asyncHandler(async (req: Request, res: Response) => {
  const { token, user } = await authService.loginUser(req.body.email, req.body.password);
  setAuthCookie(res, token); // the JWT travels in an HttpOnly cookie, NOT in the JSON body
  sendSuccess(res, user);
});

// POST /api/auth/logout
export const logout = asyncHandler(async (_req: Request, res: Response) => {
  clearAuthCookie(res);
  sendSuccess(res, { message: 'Logged out.' });
});

// GET /api/auth/me
export const me = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await authService.getCurrentUserProfile(req.user!.id));
});

// PATCH /api/auth/me
export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await authService.updateOwnProfile(req.user!, req.body));
});

// PATCH /api/auth/change-password
export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.changeOwnPassword(req.user!.id, req.body.currentPassword, req.body.newPassword);
  sendSuccess(res, { message: 'Password updated.' });
});
