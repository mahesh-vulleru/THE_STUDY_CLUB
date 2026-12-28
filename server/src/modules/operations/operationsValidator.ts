import { z } from 'zod';
import { BOOKING_STATUS } from '../../constants/statuses';

const validStatuses = Object.values(BOOKING_STATUS) as [string, ...string[]];
const validArrivalFilters = ['ALL', 'EXPECTED', 'ARRIVED', 'NO_SHOW'] as const;

export const operationsTodayQuerySchema = z.object({
  query: z.object({
    arrivalStatus: z
      .string()
      .trim()
      .refine(
        (val) => (validArrivalFilters as readonly string[]).includes(val.toUpperCase()),
        {
          message: `arrivalStatus must be one of: ${validArrivalFilters.join(', ')}`,
        }
      )
      .optional(),
  }),
});

export const operationsBookingsQuerySchema = z.object({
  query: z.object({
    date: z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(Date.parse(val)), {
        message: 'Must be a valid date string (YYYY-MM-DD or ISO 8601)',
      })
      .optional(),
    status: z
      .string()
      .trim()
      .refine(
        (val) => {
          if (val.toUpperCase() === 'ALL') return true;
          const parts = val
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);
          return parts.length > 0 && parts.every((s) => validStatuses.includes(s));
        },
        {
          message: `Status must be ALL or one of: ${validStatuses.join(', ')}`,
        }
      )
      .optional(),
    upcoming: z.enum(['true', 'false']).optional(),
    reference: z
      .string()
      .trim()
      .min(1, 'Booking reference cannot be empty')
      .max(40, 'Booking reference cannot exceed 40 characters')
      .regex(/^[a-zA-Z0-9-]+$/, 'Booking reference may only contain letters, numbers, and hyphens')
      .optional(),
    workspaceId: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{24}$/, 'workspaceId must be a valid ID')
      .optional(),
  }),
});

export const operationsMembersQuerySchema = z.object({
  query: z.object({
    q: z
      .string()
      .trim()
      .min(1, 'Search query cannot be empty')
      .max(100, 'Search query cannot exceed 100 characters')
      .regex(
        /^[a-zA-Z0-9@._+\s-]+$/,
        'Search query contains unsupported characters'
      )
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  }),
});

export const operationsMemberParamsSchema = z.object({
  params: z.object({
    memberId: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{24}$/, 'memberId must be a valid student ID'),
  }),
});

export const operationsBookingParamsSchema = z.object({
  params: z.object({
    bookingId: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{24}$/, 'bookingId must be a valid booking ID'),
  }),
});

export const createCheckInSchema = z.object({
  body: z.object({
    bookingId: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{24}$/, 'bookingId must be a valid booking ID'),
  }),
});

export const checkOutParamsSchema = z.object({
  params: z.object({
    id: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{24}$/, 'id must be a valid check-in ID'),
  }),
});

const validCheckInFilters = ['ALL', 'ACTIVE', 'COMPLETED', 'CHECKED_IN', 'CHECKED_OUT'] as const;

export const getCheckInsQuerySchema = z.object({
  query: z
    .object({
      q: z
        .string()
        .trim()
        .min(1, 'Search query cannot be empty')
        .max(100, 'Search query cannot exceed 100 characters')
        .regex(
          /^[a-zA-Z0-9@._+\s-]+$/,
          'Search query contains unsupported characters'
        )
        .optional(),
      from: z
        .string()
        .trim()
        .refine((val) => !Number.isNaN(Date.parse(val)), {
          message: 'from must be a valid date string (YYYY-MM-DD or ISO 8601)',
        })
        .optional(),
      to: z
        .string()
        .trim()
        .refine((val) => !Number.isNaN(Date.parse(val)), {
          message: 'to must be a valid date string (YYYY-MM-DD or ISO 8601)',
        })
        .optional(),
      status: z
        .string()
        .trim()
        .refine(
          (val) => (validCheckInFilters as readonly string[]).includes(val.toUpperCase()),
          {
            message: `status must be one of: ${validCheckInFilters.join(', ')}`,
          }
        )
        .optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(10),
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
