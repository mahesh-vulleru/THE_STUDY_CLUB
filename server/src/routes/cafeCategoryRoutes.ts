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

router.use(authenticate, authorize(...CAFE_ROLES));

router.get('/', validate(listCategoriesSchema), listCafeCategories);
router.post('/', validate(createCategorySchema), createCafeCategory);
router.patch('/:id', validate(updateCategorySchema), updateCafeCategory);
router.patch('/:id/archive', validate(categoryIdParamSchema), archiveCafeCategory);

export default router;
