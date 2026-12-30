import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const createSubscriptionSchema = z.object({
  body: z.object({
    membershipId: z.string().regex(objectIdRegex, 'Invalid membership plan ID'),
    billingCycle: z.enum(['MONTHLY', 'QUARTERLY']).default('MONTHLY'),
    method: z.enum(['UPI', 'CARD', 'NET_BANKING', 'CASH']).default('UPI'),
    autoRenew: z.boolean().optional().default(false),
    promoCode: z.string().trim().max(32).optional(),
  }),
});

export const seatAvailabilitySchema = z.object({
  query: z.object({
    spaceId: z.string().regex(objectIdRegex, 'Invalid space ID'),
    startTime: z.string().datetime('Valid ISO startTime is required'),
    endTime: z.string().datetime('Valid ISO endTime is required'),
  }),
});

export const createBookingSchema = z.object({
  body: z.object({
    spaceId: z.string().regex(objectIdRegex, 'Invalid space ID'),
    seatId: z.string().regex(objectIdRegex, 'Invalid seat ID'),
    startTime: z.string().datetime('Valid ISO startTime is required'),
    endTime: z.string().datetime('Valid ISO endTime is required'),
    notes: z.string().trim().max(300).optional(),
  }),
});

export const rescheduleBookingSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid booking ID'),
  }),
  body: z.object({
    startTime: z.string().datetime('Valid ISO startTime is required'),
    endTime: z.string().datetime('Valid ISO endTime is required'),
    notes: z.string().trim().max(300).optional(),
  }),
});

export const bookingIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid booking ID'),
  }),
});

export const paymentIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid payment ID'),
  }),
});

export const notificationIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid notification ID'),
  }),
});

export const eventIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid event ID'),
  }),
});

export const seatIdParamSchema = z.object({
  params: z.object({
    seatId: z.string().regex(objectIdRegex, 'Invalid seat ID'),
  }),
});

export const createWaitlistSchema = z.object({
  body: z.object({
    spaceId: z.string().regex(objectIdRegex, 'Invalid space ID'),
    startTime: z.string().datetime('Valid ISO startTime is required'),
    endTime: z.string().datetime('Valid ISO endTime is required'),
  }),
});

export const waitlistIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid waitlist ID'),
  }),
});

export const createReviewSchema = z.object({
  body: z.object({
    spaceId: z.string().regex(objectIdRegex, 'Invalid space ID').optional(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(5, 'Feedback must be at least 5 characters').max(1000),
  }),
});

export const reviewIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid review ID'),
  }),
});

export const createTicketSchema = z.object({
  body: z.object({
    category: z.enum(['PAYMENT', 'BOOKING', 'MEMBERSHIP', 'FACILITY', 'OTHER']).default('PAYMENT'),
    subject: z.string().trim().min(3).max(140),
    message: z.string().trim().min(5).max(1500),
    paymentRef: z.string().trim().max(80).optional(),
  }),
});

export const ticketIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid ticket ID'),
  }),
});

export const autoRenewSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid subscription ID'),
  }),
  body: z.object({
    autoRenew: z.boolean(),
  }),
});

export const updatePreferencesSchema = z.object({
  body: z
    .object({
      bookingReminders: z.boolean().optional(),
      expiryAlerts: z.boolean().optional(),
      announcements: z.boolean().optional(),
      emailDigest: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one preference must be provided',
    }),
});

export const updateGoalsSchema = z.object({
  body: z.object({
    dailyTargetHours: z.number().min(0.5).max(16).optional(),
    weeklyTargetHours: z.number().min(1).max(100).optional(),
  }),
});

export const logPomodoroSchema = z.object({
  body: z.object({
    label: z.string().trim().max(100).optional(),
    durationMinutes: z.number().int().min(5).max(120),
  }),
});

export const reserveLockerSchema = z.object({
  body: z.object({
    lockerCode: z.string().trim().regex(/^L-(0[1-9]|1[0-9]|20)$/i, 'Invalid locker code (L-01 to L-20)'),
    days: z.number().int().min(1).max(30).default(7),
  }),
});

export const lockerIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid locker reservation ID'),
  }),
});

export const createInviteSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid booking ID'),
  }),
  body: z.object({
    email: z.string().trim().email('Valid buddy email is required'),
  }),
});

export const respondInviteSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid invite ID'),
  }),
  body: z.object({
    status: z.enum(['ACCEPTED', 'DECLINED']),
  }),
});

export const createLostFoundSchema = z.object({
  body: z.object({
    kind: z.enum(['LOST', 'FOUND']),
    title: z.string().trim().min(2).max(100),
    description: z.string().trim().min(5).max(500),
    location: z.string().trim().min(2).max(120),
  }),
});

export const lostFoundIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid item ID'),
  }),
});

export const createBookRequestSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(140),
    author: z.string().trim().max(100).optional(),
    category: z.string().trim().max(60).optional(),
    notes: z.string().trim().max(300).optional(),
  }),
});

export const bookRequestIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid request ID'),
  }),
});

export const createNoteSchema = z.object({
  body: z.object({
    text: z.string().trim().min(1, 'Note text is required').max(200),
  }),
});

export const noteIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid note ID'),
  }),
});

export const extendBookingSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid booking ID'),
  }),
  body: z.object({
    extraHours: z.number().int().min(1).max(4).default(1),
  }),
});
