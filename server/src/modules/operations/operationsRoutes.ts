import { Router } from 'express';
import { z } from 'zod';
import { sendSuccess } from '../../utils/apiResponse';
import { markNoShow } from './noShowService';
import { ROLES } from '../../constants/roles';
import { authenticate, authorize, AuthRequest } from '../../middleware/authMiddleware';
import { validate } from '../../middleware/validate';
import * as operationsController from './operationsController';
import {
  operationsBookingParamsSchema,
  operationsBookingsQuerySchema,
  operationsMemberParamsSchema,
  operationsMembersQuerySchema,
  operationsTodayQuerySchema,
} from './operationsValidator';

const router = Router();

router.use(
  authenticate,
  authorize(ROLES.STAFF, ROLES.MANAGER, ROLES.ADMIN, ROLES.SUPER_ADMIN)
);

router.get(
  '/today',
  validate(operationsTodayQuerySchema),
  operationsController.getTodayOverview
);
router.get(
  '/bookings',
  validate(operationsBookingsQuerySchema),
  operationsController.getBookings
);
router.get(
  '/bookings/:bookingId/verify',
  validate(operationsBookingParamsSchema),
  operationsController.verifyBooking
);
router.get(
  '/members',
  validate(operationsMembersQuerySchema),
  operationsController.searchMembers
);
router.get(
  '/members/:memberId/verify',
  validate(operationsMemberParamsSchema),
  operationsController.verifyMember
);
router.get('/occupancy', operationsController.getOccupancy);

router.patch(
  '/bookings/:bookingId/no-show',
  validate(operationsBookingParamsSchema.extend({
    body: z.object({ reason: z.string().trim().min(1).max(500) }).strict(),
  })),
  async (req: AuthRequest, res, next) => {
    try {
      const result = await markNoShow(req.params.bookingId, req.user!.id, req.body.reason);
      sendSuccess(res, 200, 'Booking marked as no-show.', result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
