import { Prisma } from '@prisma/client';

// P2002 = "unique constraint failed" (e.g. two check-ins for the same member and day).
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
