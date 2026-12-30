import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const listCategoriesSchema = z.object({
  query: z.object({
    search: z.string().trim().max(100).optional(),
    status: z.enum(['ACTIVE', 'ARCHIVED', 'ALL']).optional(),
  }),
});

export const createCategorySchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Category name must be at least 2 characters')
      .max(80, 'Category name cannot exceed 80 characters'),
    description: z
      .string()
      .trim()
      .max(300, 'Description cannot exceed 300 characters')
      .optional()
      .default(''),
  }),
});

export const updateCategorySchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid category ID'),
  }),
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Category name must be at least 2 characters')
        .max(80, 'Category name cannot exceed 80 characters')
        .optional(),
      description: z
        .string()
        .trim()
        .max(300, 'Description cannot exceed 300 characters')
        .optional(),
      status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});

export const categoryIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid category ID'),
  }),
});
