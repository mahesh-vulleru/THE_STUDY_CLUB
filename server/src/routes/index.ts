import { Router } from 'express';
import authRoutes from './authRoutes';
import cafeCategoryRoutes from './cafeCategoryRoutes';
import cafeRoutes from './cafeRoutes';
import healthRoutes from './healthRoutes';
import publicRoutes from './publicRoutes';
import userRoutes from './userRoutes';

const router = Router();

router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/cafe/categories', cafeCategoryRoutes);
router.use('/cafe', cafeRoutes);
router.use('/users', userRoutes);
router.use('/', publicRoutes);

export default router;
