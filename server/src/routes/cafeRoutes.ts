import { Router } from 'express';
import { ROLES } from '../constants/roles';
import { getCafeOverview } from '../controllers/cafeController';
import { authenticate, authorize } from '../middleware/authMiddleware';
import { validate } from '../middleware/validate';
import { cafeOverviewQuerySchema } from '../validators/cafeValidator';

const router = Router();

/**
 * GET /api/v1/cafe/overview?from=&to=
 * Protected endpoint for café-authorized roles.
 */
router.get(
  '/overview',
  authenticate,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER, ROLES.STAFF),
  validate(cafeOverviewQuerySchema),
  getCafeOverview
);

export default router;
