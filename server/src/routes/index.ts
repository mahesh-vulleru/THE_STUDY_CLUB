import { Router } from 'express';
import authRoutes from './authRoutes';
import adminRoutes from './adminRoutes';
import cafeCategoryRoutes from './cafeCategoryRoutes';
import cafeInventoryRoutes from './cafeInventoryRoutes';
import cafeMenuItemRoutes from './cafeMenuItemRoutes';
import cafeOrderRoutes from './cafeOrderRoutes';
import cafeRoutes from './cafeRoutes';
import healthRoutes from './healthRoutes';
import publicRoutes from './publicRoutes';
import userRoutes from './userRoutes';
import studentRoutes from '../modules/student/student.routes';
import operationsRoutes from '../modules/operations/operationsRoutes';
import checkInRoutes from '../modules/operations/checkInRoutes';

const router = Router();

router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/cafe/categories', cafeCategoryRoutes);
router.use('/cafe/inventory', cafeInventoryRoutes);
router.use('/cafe/items', cafeMenuItemRoutes);
router.use('/cafe/orders', cafeOrderRoutes);
router.use('/cafe', cafeRoutes);
router.use('/users', userRoutes);
router.use('/student', studentRoutes);
router.use('/operations', operationsRoutes);
router.use('/check-ins', checkInRoutes);
router.use('/', publicRoutes);

export default router;
