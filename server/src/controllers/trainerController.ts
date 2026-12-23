import type { Request, Response } from 'express';
import * as bookingService from '../services/bookingService';
import * as trainerService from '../services/trainerService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const create = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await trainerService.createTrainer(req.body, req.user!), 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await trainerService.listTrainers(req.user!));
});

export const getOne = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await trainerService.getTrainer(Number(req.params.id), req.user!));
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await trainerService.updateTrainer(Number(req.params.id), req.body, req.user!));
});

export const setAvailability = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await trainerService.replaceAvailability(Number(req.params.id), req.body.slots, req.user!));
});

// GET /api/trainers/:id/slots - busy time ranges so members can pick a free time
export const busySlots = asyncHandler(async (req: Request, res: Response) => {
  const { from, to } = req.query as { from?: string; to?: string };
  sendSuccess(res, await bookingService.getTrainerBusySlots(Number(req.params.id), from, to));
});

// GET /api/trainers/me/members - the logged-in trainer's own members
export const myMembers = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await trainerService.listTrainerMembers(req.user!.trainerId!));
});
