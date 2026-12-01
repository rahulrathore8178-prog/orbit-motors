import bcrypt from 'bcryptjs';
import { AUTH } from '../../../config/rider.js';
import { config } from '../../../config/index.js';
import { Serviceman } from '../../../shared/models/Serviceman.js';
import { ApiError } from '../utils/ApiError.js';
import { generateStaffId } from '../utils/idGenerator.js';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/token.js';
import { verifyPhoneIdToken } from './otpService.js';

const hashPassword = (password) => bcrypt.hash(password, AUTH.bcryptRounds);

const assertNotSuspended = (serviceman) => {
  if (serviceman.isSuspended) throw new ApiError(403, 'Your account is suspended. Contact your manager.');
};

// Creates an access + refresh token pair and remembers the refresh token (hashed) for this device.
const issueTokens = async (serviceman, device) => {
  const accessToken = signAccessToken(serviceman);
  const refreshToken = signRefreshToken(serviceman);
  await Serviceman.updateOne(
    { _id: serviceman._id },
    {
      $push: {
        sessions: {
          $each: [
            {
              tokenHash: hashToken(refreshToken),
              expiresAt: new Date(Date.now() + config.rider.jwt.refreshExpiresDays * 86_400_000),
              device,
            },
          ],
          $slice: -AUTH.maxSessions, // oldest device is signed out when the limit is hit
        },
      },
      $set: { lastLoginAt: new Date() },
    }
  );
  return { accessToken, refreshToken };
};

// Step 1 of onboarding: OTP-verified phone -> account + system generated staffId.
export const register = async ({ name, username, idToken, device }) => {
  const phone = await verifyPhoneIdToken(idToken); // phone comes from the verified token, never from the body
  if (await Serviceman.exists({ phone })) {
    throw new ApiError(409, 'This number is already registered. Please log in with OTP.');
  }
  const staffId = await generateStaffId('SM');
  const serviceman = await Serviceman.create({ staffId, name, username, phone, phoneVerifiedAt: new Date() });
  const tokens = await issueTokens(serviceman, device);
  return { serviceman, tokens };
};

// Step 2 of onboarding (also used for first-time password on OTP-only accounts).
export const setPassword = async (servicemanId, password) => {
  const serviceman = await Serviceman.findById(servicemanId);
  if (serviceman.passwordSet) throw new ApiError(409, 'Password is already set. Use change password instead.');
  serviceman.passwordHash = await hashPassword(password);
  serviceman.passwordSet = true;
  await serviceman.save();
  return serviceman;
};

export const loginWithPassword = async ({ staffId, password, device }) => {
  const serviceman = await Serviceman.findOne({ staffId: staffId.toUpperCase() }).select('+passwordHash');
  const valid = serviceman?.passwordHash && (await bcrypt.compare(password, serviceman.passwordHash));
  if (!valid) throw new ApiError(401, 'Invalid ID or password');
  assertNotSuspended(serviceman);
  return { serviceman, tokens: await issueTokens(serviceman, device) };
};

export const loginWithOtp = async ({ idToken, device }) => {
  const phone = await verifyPhoneIdToken(idToken);
  const serviceman = await Serviceman.findOne({ phone });
  if (!serviceman) throw new ApiError(404, 'No account found for this number. Please register first.');
  assertNotSuspended(serviceman);
  return { serviceman, tokens: await issueTokens(serviceman, device) };
};

// Refresh-token rotation: the old token is deleted, a new one is issued.
export const refreshSession = async ({ refreshToken, device }) => {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, 'Session expired. Please log in again.');
  }
  const tokenHash = hashToken(refreshToken);
  const serviceman = await Serviceman.findOne({ _id: payload.sub, 'sessions.tokenHash': tokenHash });
  if (!serviceman) throw new ApiError(401, 'Session expired. Please log in again.');
  assertNotSuspended(serviceman);

  await Serviceman.updateOne({ _id: serviceman._id }, { $pull: { sessions: { tokenHash } } });
  return issueTokens(serviceman, device);
};

// Logout this device only. Always succeeds (idempotent).
export const logout = async (refreshToken) => {
  try {
    const payload = verifyRefreshToken(refreshToken);
    await Serviceman.updateOne({ _id: payload.sub }, { $pull: { sessions: { tokenHash: hashToken(refreshToken) } } });
  } catch {
    /* already invalid - nothing to revoke */
  }
};

export const logoutAllDevices = (servicemanId) => Serviceman.updateOne({ _id: servicemanId }, { $set: { sessions: [] } });

export const changePassword = async ({ servicemanId, currentPassword, newPassword, device }) => {
  const serviceman = await Serviceman.findById(servicemanId).select('+passwordHash');
  const valid = serviceman.passwordHash && (await bcrypt.compare(currentPassword, serviceman.passwordHash));
  if (!valid) throw new ApiError(401, 'Current password is incorrect');
  serviceman.passwordHash = await hashPassword(newPassword);
  serviceman.sessions = []; // sign out every other device
  await serviceman.save();
  return issueTokens(serviceman, device);
};

// "Forgot password": proving phone ownership with OTP is enough.
export const resetPasswordWithOtp = async ({ idToken, newPassword }) => {
  const phone = await verifyPhoneIdToken(idToken);
  const serviceman = await Serviceman.findOne({ phone });
  if (!serviceman) throw new ApiError(404, 'No account found for this number');
  serviceman.passwordHash = await hashPassword(newPassword);
  serviceman.passwordSet = true;
  serviceman.sessions = [];
  await serviceman.save();
};
