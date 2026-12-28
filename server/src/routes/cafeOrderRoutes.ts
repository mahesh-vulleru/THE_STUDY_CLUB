import { Router } from 'express';
import { ROLES } from '../constants/roles';
import {
  acceptCafeOrder,
  listIncomingCafeOrders,
  rejectCafeOrder,
  updateCafeOrderStatus,
} from '../controllers/cafeOrderController';
import { authenticate, authorize } from '../middleware/authMiddleware';
import { validate } from '../middleware/validate';
import {
  acceptCafeOrderSchema,
  listCafeOrdersSchema,
  rejectCafeOrderSchema,
  updateCafeOrderStatusSchema,
} from '../validators/cafeOrderValidator';

const router = Router();
const CAFE_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER, ROLES.STAFF];

router.use(authenticate, authorize(...CAFE_ROLES));

router.get('/', validate(listCafeOrdersSchema), listIncomingCafeOrders);
router.patch('/:id/accept', validate(acceptCafeOrderSchema), acceptCafeOrder);
router.patch('/:id/reject', validate(rejectCafeOrderSchema), rejectCafeOrder);
router.patch('/:id/status', validate(updateCafeOrderStatusSchema), updateCafeOrderStatus);

export default router;
