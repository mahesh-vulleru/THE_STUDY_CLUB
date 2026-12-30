import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const listInventorySchema = z.object({
  query: z.object({
    search: z.string().trim().max(100).optional(),
    category: z.string().trim().max(60).optional(),
    lowStock: z.enum(['true', 'false']).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'ALL']).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
});

export const createInventorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    category: z.string().trim().min(2).max(60).default('General'),
    quantity: z.coerce.number().min(0, 'Quantity cannot be negative'),
    unit: z.string().trim().min(1).max(20),
    minStock: z.coerce.number().min(0, 'Minimum stock cannot be negative'),
    supplierName: z.string().trim().max(100).optional().default(''),
  }),
});

export const updateInventorySchema = z.object({
  params: z.object({ id: z.string().regex(objectIdRegex, 'Invalid inventory item ID') }),
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    category: z.string().trim().min(2).max(60).optional(),
    unit: z.string().trim().min(1).max(20).optional(),
    minStock: z.coerce.number().min(0).optional(),
    supplierName: z.string().trim().max(100).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  }),
});

export const adjustStockSchema = z.object({
  params: z.object({ id: z.string().regex(objectIdRegex, 'Invalid inventory item ID') }),
  body: z.object({
    type: z.enum(['IN', 'OUT']),
    quantity: z.coerce.number().positive('Adjustment quantity must be greater than zero'),
    reason: z.string().trim().min(2, 'Reason is required').max(250),
  }),
});

export const inventoryIdParamSchema = z.object({
  params: z.object({ id: z.string().regex(objectIdRegex, 'Invalid inventory item ID') }),
});
