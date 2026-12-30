import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const listCafeOrdersSchema = z.object({
  query: z.object({
    status: z
      .enum([
        'NEW',
        'ACCEPTED',
        'REJECTED',
        'PREPARING',
        'READY',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'ACTIVE',
        'COMPLETED',
        'CANCELLED',
        'ALL',
      ])
      .optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
});

export const acceptCafeOrderSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid order ID'),
  }),
});

export const rejectCafeOrderSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid order ID'),
  }),
  body: z.object({
    reason: z
      .string()
      .trim()
      .min(3, 'Rejection reason must be at least 3 characters')
      .max(300, 'Rejection reason cannot exceed 300 characters'),
  }),
});

export const updateCafeOrderStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid order ID'),
  }),
  body: z.object({
    status: z.enum(['PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED']),
  }),
});
