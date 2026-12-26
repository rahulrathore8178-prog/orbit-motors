import { Router } from 'express';
import { errorHandler, notFound } from './middleware/error.middleware.js';
import authRoutes from './routes/authRoutes.js';
import jobRoutes from './routes/jobRoutes.js';
import leaveRoutes from './routes/leaveRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import walletRoutes from './routes/walletRoutes.js';
import { notificationRoutes } from '../../shared/controllers/notificationController.js';
import { protect } from './middleware/auth.middleware.js';

// Mounted at /api/rider. Responses use { success, message, data }, unlike the customer/admin { error } shape.
const router = Router();
router.use('/auth', authRoutes);
router.use('/me', profileRoutes);
router.use('/leaves', leaveRoutes);
router.use('/jobs', jobRoutes);
router.use('/wallet', walletRoutes);
router.use('/notifications', protect, notificationRoutes(
    (req) => ({ role: 'rider', recipient: req.serviceman._id }),
    (data) => ({ success: true, message: 'OK', data })));
router.use(notFound);
router.use(errorHandler);

export default router;