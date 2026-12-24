import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z
    .object({
      fullName: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().max(20).optional(),
      institution: z.string().trim().max(120).optional(),
      courseOrField: z.string().trim().max(120).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
});
