import { AUTH } from '../../../config/rider.js';
import { config } from '../../../config/index.js';
import { getFirebaseAuth } from './firebase.js';
import { ApiError } from '../utils/ApiError.js';
import { normalizeIndianPhone } from '../utils/phone.js';

/**
 * The ONLY place that knows how OTP is verified.
 * Client side: Firebase sends + checks the SMS code, then gives the app an ID token.
 * Server side (here): verify that token and return the verified +91 phone number.
 *
 * OTP_MODE=dev      -> token looks like "dev:9876543210" (no SMS, for local testing)
 * OTP_MODE=firebase -> real Firebase ID token
 */
export const verifyPhoneIdToken = async (idToken) => {
  if (config.rider.otpMode === 'dev') {
    const phone = idToken.startsWith('dev:') ? normalizeIndianPhone(idToken.slice(4)) : null;
    if (!phone) throw new ApiError(401, 'Dev OTP mode: send idToken as "dev:<10 digit mobile number>"');
    return phone;
  }

  let decoded;
  try {
    decoded = await getFirebaseAuth().verifyIdToken(idToken);
  } catch (err) {
    if (err instanceof ApiError) throw err; // e.g. "not configured yet"
    throw new ApiError(401, 'OTP verification failed or expired');
  }

  if (decoded.firebase?.sign_in_provider !== 'phone') {
    throw new ApiError(401, 'Token is not from phone verification');
  }
  // A stolen/old token must not work as a fresh OTP.
  if (Math.floor(Date.now() / 1000) - decoded.auth_time > AUTH.otpFreshnessSeconds) {
    throw new ApiError(401, 'OTP session expired. Please verify your number again.');
  }
  const phone = normalizeIndianPhone(decoded.phone_number);
  if (!phone) throw new ApiError(400, 'Only Indian (+91) mobile numbers are supported');
  return phone;
};
