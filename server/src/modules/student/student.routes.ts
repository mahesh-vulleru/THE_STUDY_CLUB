import { Router } from 'express';
import { ROLES } from '../../constants/roles';
import { authenticate, authorize } from '../../middleware/authMiddleware';
import * as studentController from './student.controller';

const router = Router();

router.use(
  authenticate,
  authorize(ROLES.STUDENT, ROLES.STAFF, ROLES.MANAGER, ROLES.ADMIN, ROLES.SUPER_ADMIN)
);

router.get('/overview', studentController.getOverview);

export default router;
