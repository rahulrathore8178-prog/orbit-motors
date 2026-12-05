import * as authService from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

const deviceOf = (req) => (req.get('user-agent') || 'unknown').slice(0, 120);

export const requestOtp = asyncHandler(async (req, res) => {
  const info = await authService.requestOtp(req.body);
  sendSuccess(res, info, 'OTP sent');
});

export const verifyRegistrationOtp = asyncHandler(async (req, res) => {
  const data = await authService.verifyRegistrationOtp(req.body);
  sendSuccess(res, data, 'Number verified');
});

export const register = asyncHandler(async (req, res) => {
  const { serviceman, tokens } = await authService.register({ ...req.body, device: deviceOf(req) });
  sendSuccess(res, { serviceman, tokens }, `Account created. Your OM ID is ${serviceman.staffId}`, 201);
});

export const setPassword = asyncHandler(async (req, res) => {
  const serviceman = await authService.setPassword(req.serviceman._id, req.body.password);
  sendSuccess(res, { serviceman }, 'Password set. You can now log in with your ID and password.');
});

export const login = asyncHandler(async (req, res) => {
  const { serviceman, tokens } = await authService.loginWithPassword({ ...req.body, device: deviceOf(req) });
  sendSuccess(res, { serviceman, tokens }, 'Logged in');
});

export const loginOtp = asyncHandler(async (req, res) => {
  const { serviceman, tokens } = await authService.loginWithOtp({ ...req.body, device: deviceOf(req) });
  sendSuccess(res, { serviceman, tokens }, 'Logged in');
});

export const refresh = asyncHandler(async (req, res) => {
  const tokens = await authService.refreshSession({ ...req.body, device: deviceOf(req) });
  sendSuccess(res, { tokens }, 'Session refreshed');
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.body.refreshToken);
  sendSuccess(res, null, 'Logged out');
});

export const logoutAll = asyncHandler(async (req, res) => {
  await authService.logoutAllDevices(req.serviceman._id);
  sendSuccess(res, null, 'Logged out from all devices');
});

export const changePassword = asyncHandler(async (req, res) => {
  const tokens = await authService.changePassword({
    servicemanId: req.serviceman._id,
    ...req.body,
    device: deviceOf(req),
  });
  sendSuccess(res, { tokens }, 'Password changed. Other devices were logged out.');
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPasswordWithOtp(req.body);
  sendSuccess(res, null, 'Password reset. Please log in.');
});