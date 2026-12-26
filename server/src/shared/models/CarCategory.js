import mongoose from 'mongoose'

const schema = new mongoose.Schema({
    key: { type: String, required: true, unique: true, lowercase: true, trim: true },
    label: { type: String, required: true, trim: true },
    sortOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    riderPayout: { type: Number, default: 150, min: 0 },
}, { timestamps: true })

export const CarCategory = mongoose.model('CarCategory', schema)