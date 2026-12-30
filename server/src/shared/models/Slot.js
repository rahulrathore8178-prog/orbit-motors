import mongoose from 'mongoose'

// The list of timings, shared by every city. Removed slots are kept so old bookings still resolve.
const slotSchema = new mongoose.Schema(
    {
        key: { type: String, required: true, unique: true },
        start: { type: Number, required: true, min: 0, max: 1440 }, // minutes past midnight
        end: { type: Number, required: true, min: 0, max: 1440 },
        removed: { type: Boolean, default: false },
    },
    { timestamps: true },
)

// Limit and pause for one slot in one city. date '' is the daily default.
const slotRuleSchema = new mongoose.Schema(
    {
        city: { type: String, required: true },
        date: { type: String, default: '' },
        slotKey: { type: String, required: true },
        capacity: { type: Number, required: true, min: 0, max: 50 },
        paused: { type: Boolean, default: false },
    },
    { timestamps: true },
)
slotRuleSchema.index({ city: 1, date: 1, slotKey: 1 }, { unique: true })

export const Slot = mongoose.model('Slot', slotSchema)
export const SlotRule = mongoose.model('SlotRule', slotRuleSchema)