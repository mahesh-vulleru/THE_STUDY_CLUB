import { Router } from 'express';
import authRoutes from './authRoutes';
import cafeCategoryRoutes from './cafeCategoryRoutes';
import cafeRoutes from './cafeRoutes';
import healthRoutes from './healthRoutes';
import publicRoutes from './publicRoutes';
import userRoutes from './userRoutes';
import studentRoutes from '../modules/student/student.routes';

const router = Router();

router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/cafe/categories', cafeCategoryRoutes);
router.use('/cafe', cafeRoutes);
router.use('/users', userRoutes);
router.use('/student', studentRoutes);
router.use('/', publicRoutes);

export default router;
