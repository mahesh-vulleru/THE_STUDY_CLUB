import { Router } from 'express';
import { ROLES } from '../../constants/roles';
import { authenticate, authorize } from '../../middleware/authMiddleware';
import { validate } from '../../middleware/validate';
import * as studentController from './student.controller';
import { createSubscriptionSchema } from './student.validator';

const router = Router();

router.use(
  authenticate,
  authorize(ROLES.STUDENT, ROLES.STAFF, ROLES.MANAGER, ROLES.ADMIN, ROLES.SUPER_ADMIN)
);

router.get('/overview', studentController.getOverview);
router.get('/membership', studentController.getMembership);
router.get('/subscriptions', studentController.getSubscriptions);
router.post('/subscriptions', validate(createSubscriptionSchema), studentController.createSubscription);

export default router;
