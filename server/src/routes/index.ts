import { Router } from 'express';
import authRoutes from './authRoutes';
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
router.use('/cafe', cafeRoutes);
router.use('/users', userRoutes);
router.use('/student', studentRoutes);
router.use('/operations', operationsRoutes);
router.use('/check-ins', checkInRoutes);
router.use('/', publicRoutes);

export default router;
