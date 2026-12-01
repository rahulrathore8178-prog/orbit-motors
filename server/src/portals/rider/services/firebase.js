import admin from 'firebase-admin';
import { config } from '../../../config/index.js';
import { ApiError } from '../utils/ApiError.js';

let ready = false;

// Lazy: the server boots fine without Firebase keys (dev OTP mode).
// The first real OTP verification initialises the SDK.
export const getFirebaseAuth = () => {
  if (!ready) {
    const { projectId, clientEmail, privateKey } = config.rider.firebase;
    if (!projectId || !clientEmail || !privateKey) {
      throw new ApiError(503, 'Phone verification is not configured yet');
    }
    if (!admin.apps.length) {
      admin.initializeApp({ credential: admin.credential.cert({ projectId, clientEmail, privateKey }) });
    }
    ready = true;
  }
  return admin.auth();
};
