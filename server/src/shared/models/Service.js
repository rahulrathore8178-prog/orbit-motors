import mongoose from 'mongoose'

export const PAUSE_REASONS = { coming_soon: 'Coming soon', unavailable: 'Unavailable' }

const serviceSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    duration: { type: Number, required: true, min: 1 },
    blurb: { type: String, default: '' },
    includes: { type: [String], default: [] }, // promised to the customer
    riderInstructions: { type: [String], default: [] }, // rider's working checklist (never sent to the public catalog)
    icon: { type: String, default: 'Sparkles' },
    popular: { type: Boolean, default: false },
    active: { type: Boolean, default: true }, // false = hidden from customers completely
    pausedReason: { type: String, enum: Object.keys(PAUSE_REASONS), default: null },
  },
  { timestamps: true },
)

export const Service = mongoose.model('Service', serviceSchema)