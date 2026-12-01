import mongoose from 'mongoose'

const adminSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        passwordHash: { type: String, required: true, select: false },
        active: { type: Boolean, default: true },
        tokenVersion: { type: Number, default: 0 }, // bump to sign this admin out everywhere
    },
    { timestamps: true }
)

export const Admin = mongoose.model('Admin', adminSchema)