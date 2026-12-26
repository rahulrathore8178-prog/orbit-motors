import mongoose from 'mongoose'

export const PAUSE_REASONS = { coming_soon: 'Coming soon', unavailable: 'Unavailable' }

const serviceSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true }, // permanent id, bookings point to it
    name: { type: String, required: true },
    category: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    prices: { type: mongoose.Schema.Types.Mixed }, // { hatchback: 299, suv: 399 }
    duration: { type: Number, required: true, min: 1 },
    blurb: { type: String, default: '' },
    includes: { type: [String], default: [] }, // steps shown to the customer
    riderInstructions: { type: [String], default: [] }, // never sent to the public
    icon: { type: String, default: 'Sparkles' },
    image: { type: String, default: '' },
    doorstepFee: {
      enabled: { type: Boolean, default: false },
      amount: { type: Number, default: 0, min: 0 },
    },
    sortOrder: { type: Number, default: 0 },
    popular: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    pausedReason: { type: String, enum: Object.keys(PAUSE_REASONS), default: null },
  },
  { timestamps: true },
)

export const Service = mongoose.model('Service', serviceSchema)