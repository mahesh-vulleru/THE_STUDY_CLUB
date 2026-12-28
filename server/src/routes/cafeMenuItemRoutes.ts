import { Router } from 'express';
import { ROLES } from '../constants/roles';
import {
  createCafeMenuItem,
  deleteCafeMenuItem,
  listCafeMenuItems,
  updateCafeMenuItem,
} from '../controllers/cafeMenuItemController';
import { authenticate, authorize } from '../middleware/authMiddleware';
import { validate } from '../middleware/validate';
import {
  createMenuItemSchema,
  listMenuItemsSchema,
  menuItemIdParamSchema,
  updateMenuItemSchema,
} from '../validators/cafeMenuItemValidator';

const router = Router();
const CAFE_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER, ROLES.STAFF];

router.use(authenticate, authorize(...CAFE_ROLES));

router.get('/', validate(listMenuItemsSchema), listCafeMenuItems);
router.post('/', validate(createMenuItemSchema), createCafeMenuItem);
router.patch('/:id', validate(updateMenuItemSchema), updateCafeMenuItem);
router.delete('/:id', validate(menuItemIdParamSchema), deleteCafeMenuItem);

export default router;
