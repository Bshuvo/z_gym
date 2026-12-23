// AUTHENTICATION: "Who are you?" Verifies the JWT cookie and loads the user into req.user.
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import { AUTH_COOKIE_NAME, readCookie } from '../utils/cookies';
import { verifyToken } from '../utils/token';

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = readCookie(req, AUTH_COOKIE_NAME);
    if (!token) throw new AppError(401, 'Authentication required. Please log in.');

    let userId: number;
    try {
      userId = verifyToken(token).userId;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new AppError(401, 'Your session has expired. Please log in again.');
      }
      throw new AppError(401, 'Invalid authentication token. Please log in again.');
    }

    // Always check the database: the account might have been deactivated or its role changed.
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        member: { select: { id: true } },
        trainer: { select: { id: true } },
      },
    });
    if (!user) throw new AppError(401, 'This account no longer exists.');
    if (!user.isActive) throw new AppError(403, 'Your account has been deactivated.');

    req.user = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      memberId: user.member?.id ?? null,
      trainerId: user.trainer?.id ?? null,
    };
    next();
  } catch (error) {
    next(error);
  }
}
