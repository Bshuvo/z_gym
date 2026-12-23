import type { Request, Response } from 'express';
import * as attendanceService from '../services/attendanceService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

// POST /api/attendance/validate - check eligibility WITHOUT recording a visit
export const validate = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await attendanceService.evaluateEligibility(req.body.qrCode));
});

// POST /api/attendance/check-in
export const checkIn = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await attendanceService.checkIn(req.body.qrCode), 201);
});

// POST /api/attendance/:id/check-out
export const checkOut = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await attendanceService.checkOut(Number(req.params.id)));
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await attendanceService.listAttendance(req.query as never);
  sendSuccess(res, items, 200, meta);
});
