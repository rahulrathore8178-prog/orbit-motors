import { Router } from 'express';
import * as ctrl from '../controllers/authController.js';
import { protect } from '../middleware/auth.middleware.js';
import { authLimiter } from '../middleware/rateLimiter.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  changePasswordSchema,
  loginSchema,
  otpLoginSchema,
  otpRequestSchema,
  otpVerifySchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  setPasswordSchema,
} from '../validators/authValidators.js';

const router = Router();

// public
router.post('/otp/request', authLimiter, validate(otpRequestSchema), ctrl.requestOtp);
router.post('/otp/verify', authLimiter, validate(otpVerifySchema), ctrl.verifyRegistrationOtp);
router.post('/register', authLimiter, validate(registerSchema), ctrl.register);
router.post('/login', authLimiter, validate(loginSchema), ctrl.login);
router.post('/login-otp', authLimiter, validate(otpLoginSchema), ctrl.loginOtp);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), ctrl.resetPassword);
router.post('/refresh', validate(refreshSchema), ctrl.refresh);
router.post('/logout', validate(refreshSchema), ctrl.logout);

// logged in
router.post('/set-password', protect, validate(setPasswordSchema), ctrl.setPassword);
router.post('/change-password', protect, validate(changePasswordSchema), ctrl.changePassword);
router.post('/logout-all', protect, ctrl.logoutAll);

export default router;