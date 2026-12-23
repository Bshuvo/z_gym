import type { Request, Response } from 'express';
import * as bookingService from '../services/bookingService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const create = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await bookingService.createBooking(req.user!, req.body), 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await bookingService.listBookings(req.user!, req.query as never);
  sendSuccess(res, items, 200, meta);
});

export const getOne = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await bookingService.getBooking(Number(req.params.id), req.user!));
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await bookingService.updateBookingStatus(Number(req.params.id), req.body.status, req.user!));
});
