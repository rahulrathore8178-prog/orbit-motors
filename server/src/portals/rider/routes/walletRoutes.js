import { Router } from 'express';
import * as ctrl from '../controllers/walletController.js';
import { protect } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { withdrawSchema } from '../validators/walletValidators.js';

const router = Router();
router.use(protect);

router.get('/', ctrl.getWallet);
router.post('/withdrawals', validate(withdrawSchema), ctrl.requestWithdrawal);

export default router;