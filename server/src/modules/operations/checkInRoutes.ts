import { Router } from 'express';
import { ROLES } from '../../constants/roles';
import { authenticate, authorize } from '../../middleware/authMiddleware';
import { validate } from '../../middleware/validate';
import * as operationsController from './operationsController';
import {
  checkOutParamsSchema,
  createCheckInSchema,
} from './operationsValidator';

const router = Router();

router.use(
  authenticate,
  authorize(ROLES.STAFF, ROLES.MANAGER, ROLES.ADMIN, ROLES.SUPER_ADMIN)
);

router.post('/', validate(createCheckInSchema), operationsController.checkIn);
router.patch(
  '/:id/checkout',
  validate(checkOutParamsSchema),
  operationsController.checkOut
);

export default router;
