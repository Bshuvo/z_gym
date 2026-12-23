import type { Request, Response } from 'express';
import * as attendanceService from '../services/attendanceService';
import * as memberService from '../services/memberService';
import * as membershipService from '../services/membershipService';
import * as paymentService from '../services/paymentService';
import { paginationSchema } from '../utils/pagination';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const create = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await memberService.createMember(req.body, req.user!), 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await memberService.listMembers(req.query as never);
  sendSuccess(res, items, 200, meta);
});

export const getOne = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await memberService.getMember(Number(req.params.id), req.user!));
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await memberService.updateMember(Number(req.params.id), req.body, req.user!));
});

export const setActive = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await memberService.setMemberActive(Number(req.params.id), req.body.isActive, req.user!));
});

export const getQr = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await memberService.getMemberQr(Number(req.params.id), req.user!));
});

// GET /api/members/:id/memberships  (staff, or the member themself - never trainers)
export const memberships = asyncHandler(async (req: Request, res: Response) => {
  const memberId = Number(req.params.id);
  attendanceService.assertCanViewAttendance(req.user!, memberId); // staff or the member themself
  sendSuccess(res, await membershipService.listMemberMemberships(memberId));
});

// GET /api/members/:id/payments  (staff, or the member themself - never trainers)
export const payments = asyncHandler(async (req: Request, res: Response) => {
  const memberId = Number(req.params.id);
  attendanceService.assertCanViewAttendance(req.user!, memberId);
  const query = paginationSchema.parse(req.query);
  const { items, meta } = await paymentService.listMemberPayments(memberId, query);
  sendSuccess(res, items, 200, meta);
});

// GET /api/members/:id/attendance
export const attendance = asyncHandler(async (req: Request, res: Response) => {
  const memberId = Number(req.params.id);
  attendanceService.assertCanViewAttendance(req.user!, memberId);
  const query = paginationSchema.parse(req.query);
  const { items, meta } = await attendanceService.listMemberAttendance(memberId, query);
  sendSuccess(res, items, 200, meta);
});
