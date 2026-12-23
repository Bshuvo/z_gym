// "Models" layer helpers. The real models live in prisma/schema.prisma; here we keep reusable
// Prisma `select` objects. IMPORTANT: they never include passwordHash, so it cannot leak.
import type { Prisma } from '@prisma/client';

export const safeUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export const userNameSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} satisfies Prisma.UserSelect;
