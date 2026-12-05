import mongoose from 'mongoose'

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
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export const Service = mongoose.model('Service', serviceSchema)