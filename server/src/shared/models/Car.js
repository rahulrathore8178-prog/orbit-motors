import mongoose from 'mongoose'

const carSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    type: { type: String, required: true },
    multiplier: { type: Number, required: true, min: 0 },
    active: { type: Boolean, default: true },
    carCategory: { type: String },
  },
  { timestamps: true },
)

export const Car = mongoose.model('Car', carSchema)
