// One shared Prisma client for the whole app. Prisma keeps a connection pool to PostgreSQL,
// so we create it once and import it everywhere.
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
