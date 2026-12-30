import { Router } from 'express';
import * as adminController from '../controllers/adminController';
import { ROLES } from '../constants/roles';
import { authenticate, authorize } from '../middleware/authMiddleware';

const router = Router();

router.use(authenticate, authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN));

router.get('/overview', adminController.getOverviewStats);

export default router;
