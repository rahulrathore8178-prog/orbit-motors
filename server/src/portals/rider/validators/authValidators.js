import { z } from 'zod';
import { CITIES } from '../../../config/index.js';
import { passwordSchema, phoneSchema } from './common.js';
import { emergencyContactSchema, shiftStartSchema } from './profileValidators.js';

const code = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP');

export const otpRequestSchema = z.object({
  phone: phoneSchema,
  purpose: z.enum(['register', 'login', 'reset_password']),
});

export const otpVerifySchema = z.object({ phone: phoneSchema, code });

export const registerSchema = z.object({
  verificationToken: z.string().min(1, 'Verify your mobile number first'),
  name: z.string().trim().min(2).max(80),
  password: passwordSchema,
  city: z.enum(CITIES, { error: 'Select a valid city' }),
  experienceYears: z.number().int().min(0).max(60),
  emergencyContact: emergencyContactSchema.optional(),
  shiftStart: shiftStartSchema.default(9),
});

export const loginSchema = z.object({
  staffId: z.string().trim().min(1, 'OM ID is required'),
  password: z.string().min(1, 'Password is required'),
});

export const otpLoginSchema = z.object({ phone: phoneSchema, code });
export const refreshSchema = z.object({ refreshToken: z.string().min(1) });
export const setPasswordSchema = z.object({ password: passwordSchema });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema });
export const resetPasswordSchema = z.object({ phone: phoneSchema, code, newPassword: passwordSchema });