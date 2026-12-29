import { Router } from 'express';
import { ROLES } from '../constants/roles';
import {
  adjustInventoryStock,
  createInventoryItem,
  deactivateInventoryItem,
  getInventoryTransactions,
  listInventory,
  updateInventoryItem,
} from '../controllers/cafeInventoryController';
import { authenticate, authorize } from '../middleware/authMiddleware';
import { validate } from '../middleware/validate';
import {
  adjustStockSchema,
  createInventorySchema,
  inventoryIdParamSchema,
  listInventorySchema,
  updateInventorySchema,
} from '../validators/cafeInventoryValidator';

const router = Router();
const CAFE_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER, ROLES.STAFF];

router.use(authenticate, authorize(...CAFE_ROLES));

router.get('/', validate(listInventorySchema), listInventory);
router.post('/', validate(createInventorySchema), createInventoryItem);
router.patch('/:id', validate(updateInventorySchema), updateInventoryItem);
router.delete('/:id', validate(inventoryIdParamSchema), deactivateInventoryItem);
router.post('/:id/adjust', validate(adjustStockSchema), adjustInventoryStock);
router.get('/:id/transactions', validate(inventoryIdParamSchema), getInventoryTransactions);

export default router;
