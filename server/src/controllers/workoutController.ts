import type { Request, Response } from 'express';
import * as workoutService from '../services/workoutService';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const create = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await workoutService.createPlan(req.user!, req.body), 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { items, meta } = await workoutService.listPlans(req.user!, req.query as never);
  sendSuccess(res, items, 200, meta);
});

export const getOne = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await workoutService.getPlan(Number(req.params.id), req.user!));
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await workoutService.updatePlan(Number(req.params.id), req.user!, req.body));
});

export const addExercise = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await workoutService.addExercise(Number(req.params.id), req.user!, req.body), 201);
});

export const updateExercise = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await workoutService.updateExercise(Number(req.params.exerciseId), req.user!, req.body));
});

export const deleteExercise = asyncHandler(async (req: Request, res: Response) => {
  await workoutService.deleteExercise(Number(req.params.exerciseId), req.user!);
  sendSuccess(res, { message: 'Exercise removed.' });
});

export const recordProgress = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await workoutService.recordProgress(Number(req.params.id), req.user!, req.body), 201);
});

export const listProgress = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, await workoutService.listProgress(Number(req.params.id), req.user!));
});
