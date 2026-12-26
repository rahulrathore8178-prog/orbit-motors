import mongoose from 'mongoose'

const schema = new mongoose.Schema({
    role: { type: String, enum: ['admin', 'rider'], required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'Serviceman', default: null },
    title: String,
    message: String,
    link: String,
    dedupeKey: { type: String, unique: true },
    readAt: { type: Date, default: null },
}, { timestamps: true })
schema.index({ role: 1, recipient: 1, createdAt: -1 })

export const Notification = mongoose.model('Notification', schema)