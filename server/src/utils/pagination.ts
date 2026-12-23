import { z } from 'zod';

// Reusable query-string rules: ?page=2&pageSize=10
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export type PaginationInput = z.infer<typeof paginationSchema>;

// Converts page numbers into Prisma's skip/take.
export function getPagination({ page, pageSize }: PaginationInput) {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

export function buildPageMeta({ page, pageSize }: PaginationInput, total: number) {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
