import { Router } from 'express';
import { ROLES } from '../../constants/roles';
import { authenticate, authorize } from '../../middleware/authMiddleware';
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

export default router;
