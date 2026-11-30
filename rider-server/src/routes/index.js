import { Router } from 'express';
import authRoutes from './authRoutes.js';
import jobRoutes from './jobRoutes.js';
import leaveRoutes from './leaveRoutes.js';
import profileRoutes from './profileRoutes.js';

// Mounted at /api/v1/serviceman
const router = Router();
router.use('/auth', authRoutes);
router.use('/me', profileRoutes);
router.use('/leaves', leaveRoutes);
router.use('/jobs', jobRoutes);

export default router;
