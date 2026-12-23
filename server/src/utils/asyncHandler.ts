import type { NextFunction, Request, RequestHandler, Response } from 'express';

// Express 4 does not catch errors from async functions. This wrapper forwards them to the
// central error handler so controllers can simply `throw` or `await` freely.
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}
