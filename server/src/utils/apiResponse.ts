import type { Response } from 'express';

// Every successful response has the same shape: { success: true, data, meta? }
export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: Record<string, unknown>,
) {
  res.status(statusCode).json({ success: true, data, ...(meta ? { meta } : {}) });
}
