import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { config } from '../../../config/index.js';

const { jwt: jwtConfig } = config.rider;

export const signAccessToken = (serviceman) =>
  jwt.sign({ sub: String(serviceman._id), type: 'access' }, jwtConfig.accessSecret, {
    expiresIn: jwtConfig.accessExpires,
  });

export const signRefreshToken = (serviceman) =>
  jwt.sign({ sub: String(serviceman._id), type: 'refresh', jti: crypto.randomUUID() }, jwtConfig.refreshSecret, {
    expiresIn: `${jwtConfig.refreshExpiresDays}d`,
  });

// Proof that a phone number passed OTP verification. Used once, by the register call.
export const signPhoneToken = (phone) =>
  jwt.sign({ sub: phone, type: 'phone-verified' }, jwtConfig.accessSecret, { expiresIn: '15m' });

const verify = (token, secret, type) => {
  const payload = jwt.verify(token, secret);
  if (payload.type !== type) throw new Error('Wrong token type');
  return payload;
};

export const verifyAccessToken = (token) => verify(token, jwtConfig.accessSecret, 'access');
export const verifyRefreshToken = (token) => verify(token, jwtConfig.refreshSecret, 'refresh');

// Refresh tokens are stored hashed, so a DB leak can't be used to log in.
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
export const verifyPhoneToken = (token) => verify(token, jwtConfig.accessSecret, 'phone-verified');