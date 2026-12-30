import { Router } from 'express';
import { ROLES } from '../constants/roles';
import {
  listStudentCafeMenu,
  updateCafeMenuItemAvailability,
} from '../controllers/cafeMenuItemController';
import { authenticate, authorize } from '../middleware/authMiddleware';
import { validate } from '../middleware/validate';
import {
  listMenuItemsSchema,
  updateAvailabilitySchema,
} from '../validators/cafeMenuItemValidator';

const router = Router();
const CAFE_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER, ROLES.STAFF];

// Student-facing menu with real-time availability (canOrder flag)
router.get('/', validate(listMenuItemsSchema), listStudentCafeMenu);

// Staff-only instant availability toggle
router.patch(
  '/:id/availability',
  authenticate,
  authorize(...CAFE_ROLES),
  validate(updateAvailabilitySchema),
  updateCafeMenuItemAvailability
);

export default router;
