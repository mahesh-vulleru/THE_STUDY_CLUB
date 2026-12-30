import { Router } from 'express';
import { ROLES } from '../constants/roles';
import {
  archiveCafeCategory,
  createCafeCategory,
  listCafeCategories,
  updateCafeCategory,
} from '../controllers/cafeCategoryController';
import { authenticate, authorize } from '../middleware/authMiddleware';
import { validate } from '../middleware/validate';
import {
  categoryIdParamSchema,
  createCategorySchema,
  listCategoriesSchema,
  updateCategorySchema,
} from '../validators/cafeCategoryValidator';

const router = Router();

const CAFE_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER, ROLES.STAFF];

router.use(authenticate);

// All authenticated users (including students browsing the café menu) may read categories
router.get('/', validate(listCategoriesSchema), listCafeCategories);

// Only café-authorized staff/management may mutate categories
router.post('/', authorize(...CAFE_ROLES), validate(createCategorySchema), createCafeCategory);
router.patch('/:id', authorize(...CAFE_ROLES), validate(updateCategorySchema), updateCafeCategory);
router.patch('/:id/archive', authorize(...CAFE_ROLES), validate(categoryIdParamSchema), archiveCafeCategory);

export default router;
