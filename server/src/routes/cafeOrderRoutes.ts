import { Router } from 'express';
import { ROLES } from '../constants/roles';
import { listIncomingCafeOrders } from '../controllers/cafeOrderController';
import { authenticate, authorize } from '../middleware/authMiddleware';
import { validate } from '../middleware/validate';
import { listCafeOrdersSchema } from '../validators/cafeOrderValidator';

const router = Router();
const CAFE_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER, ROLES.STAFF];

router.use(authenticate, authorize(...CAFE_ROLES));

router.get('/', validate(listCafeOrdersSchema), listIncomingCafeOrders);

export default router;
