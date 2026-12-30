import { Router } from 'express';
import { ROLES } from '../constants/roles';
import {
  createCafeMenuItem,
  deleteCafeMenuItem,
  listCafeMenuItems,
  searchFoodReferenceImages,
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

router.use(authenticate);

// All authenticated users (including students browsing the café menu) may read menu items
router.get('/', validate(listMenuItemsSchema), listCafeMenuItems);

// Staff-only online food image search (keeps API keys server-side)
router.get('/image-search', authorize(...CAFE_ROLES), searchFoodReferenceImages);

// Only café-authorized staff/management may mutate menu items
router.post('/', authorize(...CAFE_ROLES), validate(createMenuItemSchema), createCafeMenuItem);
router.patch('/:id', authorize(...CAFE_ROLES), validate(updateMenuItemSchema), updateCafeMenuItem);
router.delete('/:id', authorize(...CAFE_ROLES), validate(menuItemIdParamSchema), deleteCafeMenuItem);

export default router;
