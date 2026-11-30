import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const signAccessToken = (serviceman) =>
  jwt.sign({ sub: String(serviceman._id), type: 'access' }, env.jwt.accessSecret, {
    expiresIn: env.jwt.accessExpires,
  });

export const signRefreshToken = (serviceman) =>
  jwt.sign({ sub: String(serviceman._id), type: 'refresh', jti: crypto.randomUUID() }, env.jwt.refreshSecret, {
    expiresIn: `${env.jwt.refreshExpiresDays}d`,
  });

const verify = (token, secret, type) => {
  const payload = jwt.verify(token, secret);
  if (payload.type !== type) throw new Error('Wrong token type');
  return payload;
};

export const verifyAccessToken = (token) => verify(token, env.jwt.accessSecret, 'access');
export const verifyRefreshToken = (token) => verify(token, env.jwt.refreshSecret, 'refresh');

// Refresh tokens are stored hashed, so a DB leak can't be used to log in.
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
