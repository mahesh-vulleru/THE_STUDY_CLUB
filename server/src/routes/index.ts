import { Router } from 'express';
import authRoutes from './authRoutes';
import healthRoutes from './healthRoutes';
import publicRoutes from './publicRoutes';
import userRoutes from './userRoutes';
import operationsRoutes from '../modules/operations/operationsRoutes';

const router = Router();

router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/operations', operationsRoutes);
router.use('/', publicRoutes);

export default router;
