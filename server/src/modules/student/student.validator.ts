import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const createSubscriptionSchema = z.object({
  body: z.object({
    membershipId: z.string().regex(objectIdRegex, 'Invalid membership plan ID'),
    billingCycle: z.enum(['MONTHLY', 'QUARTERLY']).default('MONTHLY'),
    method: z.enum(['UPI', 'CARD', 'NET_BANKING', 'CASH']).default('UPI'),
    autoRenew: z.boolean().optional().default(false),
  }),
});
