import mongoose from 'mongoose'

// One document per phone. It holds the current code (hashed) plus the send/attempt counters used for rate limiting.
const otpSchema = new mongoose.Schema({
    phone: { type: String, required: true, unique: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    sendCount: { type: Number, default: 1 },
    windowStart: { type: Date, default: Date.now },
    sentAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    purgeAt: { type: Date, required: true }, // MongoDB removes the document automatically after this
})

otpSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 })

export const Otp = mongoose.model('otp', otpSchema)