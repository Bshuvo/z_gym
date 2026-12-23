import type { Request, Response } from 'express';
import * as paymentService from '../services/paymentService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const create = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await paymentService.recordPayment(req.body, req.user!), 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await paymentService.listPayments(req.query as never);
  sendSuccess(res, items, 200, meta);
});

export const getOne = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await paymentService.getPayment(Number(req.params.id), req.user!));
});

export const receipt = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await paymentService.getReceipt(Number(req.params.id), req.user!));
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await paymentService.updatePaymentStatus(Number(req.params.id), req.body.status, req.user!));
});
