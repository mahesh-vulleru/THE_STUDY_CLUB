import { Router } from 'express';
import { ROLES } from '../../constants/roles';
import { authenticate, authorize } from '../../middleware/authMiddleware';
import * as operationsController from './operationsController';

const router = Router();

router.get(
  '/today',
  authenticate,
  authorize(ROLES.STAFF, ROLES.MANAGER, ROLES.ADMIN, ROLES.SUPER_ADMIN),
  operationsController.getTodayOverview
);

export default router;
