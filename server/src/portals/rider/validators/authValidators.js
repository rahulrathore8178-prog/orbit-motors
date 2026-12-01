import { z } from 'zod';
import { passwordSchema } from './common.js';

const idToken = z.string().min(1, 'idToken is required');

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[A-Za-z0-9._]+$/, 'Only letters, numbers, dot and underscore allowed'),
  idToken,
});

export const loginSchema = z.object({
  staffId: z.string().trim().min(1, 'Serviceman ID is required'),
  password: z.string().min(1, 'Password is required'),
});

export const otpLoginSchema = z.object({ idToken });
export const refreshSchema = z.object({ refreshToken: z.string().min(1) });
export const setPasswordSchema = z.object({ password: passwordSchema });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema });
export const resetPasswordSchema = z.object({ idToken, newPassword: passwordSchema });
