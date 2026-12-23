// AUTHORIZATION: "Are you allowed to do this?" Checks the role of req.user.
// Usage in a route:  router.get('/x', authenticate, authorize('ADMIN', 'RECEPTIONIST'), handler)
import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@prisma/client';
import { AppError } from '../utils/AppError';

export function authorize(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError(401, 'Authentication required. Please log in.'));
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'You do not have permission to perform this action.'));
    }
    next();
  };
}
