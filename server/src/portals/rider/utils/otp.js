import crypto from 'node:crypto';
import { config, isProd } from '../../../config/index.js';
import Otp from '../../../shared/models/otp.model.js';
import { ApiError } from './ApiError.js';

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;

const LABELS = {
    register: 'SERVICEPARTNER REGISTRATION OTP',
    login: 'SERVICEPARTNER LOGIN OTP',
    reset_password: 'SERVICEPARTNER PASSWORD RESET OTP',
};

const secret = () => process.env.OTP_SECRET || config.rider.jwt.accessSecret;
const hash = (phone, code) => crypto.createHmac('sha256', secret()).update(`${phone}:${code}`).digest('hex');

// TODO: swap for MSG91 / Gupshup / Twilio. Only this function changes.
async function sendSms(phone, purpose, code) {
    if (isProd) throw new ApiError(503, 'SMS delivery is not configured yet');
    console.log(`\n[${LABELS[purpose]}] ${phone}  ->  ${code}   (valid for 5 minutes)\n`);
}

export async function issueOtp(phone, purpose) {
    const existing = await Otp.findOne({ phone, purpose });
    if (existing) {
        const waitMs = RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt.getTime());
        if (waitMs > 0) throw new ApiError(429, `Please wait ${Math.ceil(waitMs / 1000)}s before requesting another OTP`);
    }
    const code = String(crypto.randomInt(100000, 1000000));
    await Otp.findOneAndUpdate(
        { phone, purpose },
        { codeHash: hash(phone, code), attempts: 0, lastSentAt: new Date(), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
        { upsert: true }
    );
    await sendSms(phone, purpose, code);
    return { expiresInSeconds: OTP_TTL_MS / 1000, resendAfterSeconds: RESEND_COOLDOWN_MS / 1000 };
}

// Single use: a correct code is deleted straight away.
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
        throw new ApiError(400, `Invalid OTP (${MAX_ATTEMPTS - doc.attempts} attempts left)`);
    }
    await doc.deleteOne();
}