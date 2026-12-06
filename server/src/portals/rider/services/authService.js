import argon2 from 'argon2';
import { AUTH } from '../../../config/rider.js';
import { config } from '../../../config/index.js';
import { Serviceman } from '../../../shared/models/Serviceman.js';
import { ApiError } from '../utils/ApiError.js';
import { generateStaffId } from '../utils/idGenerator.js';
import { issueOtp, verifyOtp } from '../utils/otp.js';
import { hashToken, signAccessToken, signPhoneToken, signRefreshToken, verifyPhoneToken, verifyRefreshToken } from '../utils/token.js';

const log = (...args) => console.log('[ServicePartner]', ...args);

// argon2id with the library defaults (memory-hard; salt is generated and stored inside the hash).
const hashPassword = (password) => argon2.hash(password, { type: argon2.argon2id });
const DUMMY_HASH = await hashPassword('not-a-real-password'); // keeps timing equal for unknown IDs

const verifyPassword = async (hash, password) => {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false; // malformed / old non-argon2 hash
  }
};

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

// ---------- OTP ----------

export const requestOtp = async ({ phone, purpose }) => {
  const exists = await Serviceman.exists({ phone });
  if (purpose === 'register' && exists) throw new ApiError(409, 'This number is already registered. Please log in.');
  if (purpose !== 'register' && !exists) throw new ApiError(404, 'No account found for this number. Please register first.');
  const info = await issueOtp(phone, purpose);
  log(`otp requested: purpose=${purpose} phone=${phone}`);
  return info;
};

// Registration step 1: a correct code swaps for a short-lived proof of phone ownership.
export const verifyRegistrationOtp = async ({ phone, code }) => {
  await verifyOtp(phone, 'register', code);
  log(`registration otp verified: phone=${phone}`);
  return { verificationToken: signPhoneToken(phone) };
};

// ---------- Registration (after OTP) ----------

export const register = async ({ verificationToken, name, password, city, experienceYears, emergencyContact, shiftStart, device }) => {
  let phone;
  try {
    phone = verifyPhoneToken(verificationToken).sub; // phone comes from the verified token, never from the body
  } catch {
    throw new ApiError(401, 'Phone verification expired. Please verify your number again.');
  }
  if (emergencyContact?.phone === phone) throw new ApiError(400, 'Emergency contact must be a different number');
  if (await Serviceman.exists({ phone })) throw new ApiError(409, 'This number is already registered. Please log in.');

  const staffId = await generateStaffId('SM'); // the OM ID, e.g. OM-SM-1001
  const serviceman = await Serviceman.create({
    staffId,
    name,
    phone,
    phoneVerifiedAt: new Date(),
    passwordHash: await hashPassword(password),
    passwordSet: true,
    city,
    experienceYears,
    shiftStart,
    ...(emergencyContact && { emergencyContact }),
  });
  const tokens = await issueTokens(serviceman, device);
  log(`registered: staffId=${staffId} phone=${phone} city=${city}`);
  return { serviceman, tokens };
};

// Only needed for old accounts created before passwords were part of registration.
export const setPassword = async (servicemanId, password) => {
  const serviceman = await Serviceman.findById(servicemanId);
  if (serviceman.passwordSet) throw new ApiError(409, 'Password is already set. Use change password instead.');
  serviceman.passwordHash = await hashPassword(password);
  serviceman.passwordSet = true;
  await serviceman.save();
  return serviceman;
};

// ---------- Login ----------

export const loginWithPassword = async ({ staffId, password, device }) => {
  const id = staffId.toUpperCase();
  const serviceman = await Serviceman.findOne({ staffId: id }).select('+passwordHash');
  const valid = await verifyPassword(serviceman?.passwordHash ?? DUMMY_HASH, password);
  if (!serviceman || !serviceman.passwordHash || !valid) {
    log(`password login FAILED: staffId=${id}`);
    throw new ApiError(401, 'Invalid OM ID or password');
  }
  assertNotSuspended(serviceman);
  log(`password login OK: staffId=${serviceman.staffId}`);
  return { serviceman, tokens: await issueTokens(serviceman, device) };
};

export const loginWithOtp = async ({ phone, code, device }) => {
  const serviceman = await Serviceman.findOne({ phone });
  if (!serviceman) throw new ApiError(404, 'No account found for this number. Please register first.');
  try {
    await verifyOtp(phone, 'login', code);
  } catch (err) {
    log(`otp login FAILED: phone=${phone} reason="${err.message}"`);
    throw err;
  }
  assertNotSuspended(serviceman);
  log(`otp login OK: staffId=${serviceman.staffId} phone=${phone}`);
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
  const valid = serviceman.passwordHash && (await verifyPassword(serviceman.passwordHash, currentPassword));
  if (!valid) throw new ApiError(401, 'Current password is incorrect');
  serviceman.passwordHash = await hashPassword(newPassword);
  serviceman.sessions = []; // sign out every other device
  await serviceman.save();
  return issueTokens(serviceman, device);
};

// "Forgot password": proving phone ownership with OTP is enough.
export const resetPasswordWithOtp = async ({ phone, code, newPassword }) => {
  const serviceman = await Serviceman.findOne({ phone });
  if (!serviceman) throw new ApiError(404, 'No account found for this number');
  await verifyOtp(phone, 'reset_password', code);
  serviceman.passwordHash = await hashPassword(newPassword);
  serviceman.passwordSet = true;
  serviceman.sessions = [];
  await serviceman.save();
  log(`password reset: staffId=${serviceman.staffId}`);
};