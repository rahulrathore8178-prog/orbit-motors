import mongoose from 'mongoose'

const customerOtpSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  sendCount: { type: Number, default: 1 },
  windowStart: { type: Date, default: Date.now },
  sentAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  purgeAt: { type: Date, required: true },
})

customerOtpSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 })

export const Otp =
  mongoose.models.CustomerOtp ?? mongoose.model('CustomerOtp', customerOtpSchema, 'customer_otps')
