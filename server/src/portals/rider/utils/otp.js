import crypto from 'node:crypto';
import Otp from '../../../shared/models/otp.model.js';
import { ApiError } from './ApiError.js';

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;

const hash = (phone, code) =>
    crypto.createHmac('sha256', process.env.OTP_SECRET).update(`${phone}:${code}`).digest('hex');

// TODO: swap for MSG91 / Gupshup / Twilio
async function sendSms(phone, text) {
    console.log(`[SMS → ${phone}] ${text}`);
}

export async function issueOtp(phone, purpose) {
    const existing = await Otp.findOne({ phone, purpose });
    if (existing && Date.now() - existing.lastSentAt.getTime() < RESEND_COOLDOWN_MS) {
        throw new ApiError(429, 'Please wait a few seconds before requesting another OTP');
    }
    const code = String(crypto.randomInt(100000, 1000000));
    await Otp.findOneAndUpdate(
        { phone, purpose },
        { codeHash: hash(phone, code), attempts: 0, lastSentAt: new Date(), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
        { upsert: true }
    );
    await sendSms(phone, `Your orbit motors partner OTP is ${code}. Valid for 5 minutes.`);
    return process.env.NODE_ENV === 'production' ? undefined : code; // only exposed in dev
}

export async function verifyOtp(phone, purpose, code) {
    const doc = await Otp.findOne({ phone, purpose });
    if (!doc || doc.expiresAt < new Date()) throw new ApiError(400, 'OTP expired or not requested');
    if (doc.attempts >= MAX_ATTEMPTS) {
        await doc.deleteOne();
        throw new ApiError(429, 'Too many wrong attempts. Request a new OTP');
    }
    const ok = crypto.timingSafeEqual(Buffer.from(doc.codeHash), Buffer.from(hash(phone, code)));
    if (!ok) {
        doc.attempts += 1;
        await doc.save();
        throw new ApiError(400, 'Invalid OTP');
    }
    await doc.deleteOne(); // single use
}