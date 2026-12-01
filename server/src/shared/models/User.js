import mongoose from 'mongoose'

export const ROLES = ['customer', 'admin']

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, default: '' },
    role: { type: String, enum: ROLES, default: 'customer' },
    lastService: { type: String, default: '' },
  },
  { timestamps: true },
)

export const User = mongoose.model('User', userSchema)

export const publicUser = (u) => ({ id: String(u._id), name: u.name, email: u.email, phone: u.phone, role: u.role })
