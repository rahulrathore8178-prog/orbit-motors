import mongoose from 'mongoose'

const otpSchema = new mongoose.Schema({
    phone: {
        type: String, required: true
    },
    purpose: {
        type: String,
        enum: ['login', 'register', 'reset_password'],
        required: true
    },
    codeHash: {
        type: String,
        required: true
    },
    attempts: {
        type: Number,
        default: 0
    },
    lastSentAt: { type: Date, default: Date.now },
    expiresAt: {
        type: Date,
        required: true
    }
})
otpSchema.index({ phone: 1, purpose: 1 }, { unique: true });
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // Mongo auto-deletes expired OTPs

// Own collection: the customer flow uses the 'otps' collection with a different shape and indexes.
export default mongoose.model('PartnerOtp', otpSchema, 'partner_otps')