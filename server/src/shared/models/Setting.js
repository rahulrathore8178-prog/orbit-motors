import mongoose from 'mongoose'

// One document per settings group; "booking" holds the same-day rules.
const settingSchema = new mongoose.Schema(
    {
        key: { type: String, required: true, unique: true },
        sameDayEnabled: { type: Boolean, default: false },
        leadMinutes: { type: Number, default: 60, min: 0, max: 720 },
    },
    { timestamps: true },
)

export const Setting = mongoose.model('Setting', settingSchema)