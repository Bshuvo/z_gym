// The LAST middleware in the chain. Every error ends up here and becomes a clean JSON response.
// Clients never see stack traces, SQL or database internals.
import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Validation failed. Please check the highlighted fields.',
      errors: error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({ success: false, message: error.message });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      res.status(409).json({ success: false, message: 'A record with the same unique value already exists.' });
      return;
    }
    if (error.code === 'P2025') {
      res.status(404).json({ success: false, message: 'The requested record was not found.' });
      return;
    }
    if (error.code === 'P2003') {
      res.status(409).json({ success: false, message: 'This record is linked to other records.' });
      return;
    }
    if (error.code === 'P2034') {
      res.status(409).json({ success: false, message: 'Conflicting request. Please try again.' });
      return;
    }
  }

  // express.json() throws this when the request body is not valid JSON.
  if ((error as { type?: string })?.type === 'entity.parse.failed') {
    res.status(400).json({ success: false, message: 'The request body is not valid JSON.' });
    return;
  }

  console.error('Unexpected error:', error); // full details stay in the server log only
  res.status(500).json({ success: false, message: 'Something went wrong on the server.' });
}
