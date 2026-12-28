import { z } from 'zod';

const isoDateString = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Must be a valid date string (ISO 8601 or YYYY-MM-DD)',
  });

export const cafeOverviewQuerySchema = z.object({
  query: z
    .object({
      from: isoDateString.optional(),
      to: isoDateString.optional(),
    })
    .refine(
      (q) => {
        if (!q.from || !q.to) return true;
        return new Date(q.from).getTime() <= new Date(q.to).getTime();
      },
      {
        message: "'from' date must be earlier than or equal to 'to' date",
        path: ['from'],
      }
    ),
});
