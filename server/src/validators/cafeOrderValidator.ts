import { z } from 'zod';

export const listCafeOrdersSchema = z.object({
  query: z.object({
    status: z.enum(['NEW', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'ALL']).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
});
