// src/shared/models/Admin.js
import mongoose from 'mongoose'

const adminSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 60 },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        passwordHash: { type: String, required: true, select: false },
        active: { type: Boolean, default: true },
        tokenVersion: { type: Number, default: 0 }, // bump to sign this admin out everywhere
        // Placeholder for the future superadmin / subadmin work.
        // Not used for any checks yet; every admin currently has full access.
        level: { type: String, enum: ['admin', 'superadmin'], default: 'admin' },
    },
    { timestamps: true },
)

export const Admin = mongoose.model('Admin', adminSchema)