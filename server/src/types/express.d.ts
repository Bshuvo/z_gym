// Tells TypeScript that after the authenticate middleware runs, req.user exists.
import type { Role } from '@prisma/client';

export interface AuthUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  memberId: number | null; // set when role === MEMBER
  trainerId: number | null; // set when role === TRAINER
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
