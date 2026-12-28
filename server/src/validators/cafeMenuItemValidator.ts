import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const optionalImageUrl = z
  .string()
  .trim()
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val) || val.startsWith('/'),
    { message: 'Image URL must start with http://, https://, or /' }
  )
  .optional()
  .default('');

export const listMenuItemsSchema = z.object({
  query: z
    .object({
      search: z.string().trim().max(100).optional(),
      category: z.string().regex(objectIdRegex, 'Invalid category ID').optional(),
      status: z.enum(['ACTIVE', 'INACTIVE', 'ALL']).optional(),
      availability: z.enum(['AVAILABLE', 'UNAVAILABLE', 'SOLD_OUT', 'ALL']).optional(),
      minPrice: z.coerce.number().min(0, 'Min price cannot be negative').optional(),
      maxPrice: z.coerce.number().min(0, 'Max price cannot be negative').optional(),
      sort: z.enum(['name_asc', 'price_asc', 'price_desc', 'newest']).optional(),
      page: z.coerce.number().int().min(1).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional(),
    })
    .refine(
      (q) =>
        q.minPrice === undefined ||
        q.maxPrice === undefined ||
        q.minPrice <= q.maxPrice,
      {
        message: 'Min price cannot be greater than max price',
        path: ['minPrice'],
      }
    ),
});

export const createMenuItemSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Item name must be at least 2 characters')
      .max(100, 'Item name cannot exceed 100 characters'),
    category: z.string().regex(objectIdRegex, 'Valid category ID is required'),
    description: z.string().trim().max(400).optional().default(''),
    price: z.coerce.number().positive('Price must be greater than zero'),
    imageUrl: optionalImageUrl,
    preparationTimeMinutes: z.coerce
      .number()
      .int('Preparation time must be a whole number')
      .min(1, 'Preparation time must be at least 1 minute')
      .max(180, 'Preparation time cannot exceed 180 minutes'),
  }),
});

export const updateMenuItemSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid menu item ID'),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      category: z.string().regex(objectIdRegex, 'Invalid category ID').optional(),
      description: z.string().trim().max(400).optional(),
      price: z.coerce.number().positive('Price must be greater than zero').optional(),
      imageUrl: z
        .string()
        .trim()
        .refine(
          (val) => !val || /^https?:\/\/.+/i.test(val) || val.startsWith('/'),
          { message: 'Image URL must start with http://, https://, or /' }
        )
        .optional(),
      preparationTimeMinutes: z.coerce.number().int().min(1).max(180).optional(),
      status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});

export const menuItemIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid menu item ID'),
  }),
});
