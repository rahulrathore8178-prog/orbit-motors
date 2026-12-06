import mongoose from 'mongoose'
import { SHIFT_REQUEST_STATUS, SHIFT_STARTS } from '../../config/rider.js'

const shiftRequestSchema = new mongoose.Schema(
    {
        serviceman: { type: mongoose.Schema.Types.ObjectId, ref: 'Serviceman', required: true },
        fromStart: { type: Number, enum: SHIFT_STARTS, required: true },
        toStart: { type: Number, enum: SHIFT_STARTS, required: true },
        reason: { type: String, trim: true, maxlength: 200 },
        status: { type: String, enum: Object.values(SHIFT_REQUEST_STATUS), default: SHIFT_REQUEST_STATUS.PENDING },
        adminNote: { type: String, trim: true, maxlength: 200 },
        decidedBy: String,
        decidedAt: Date,
        effectiveFrom: String, // YYYY-MM-DD, set on approval
    },
    { timestamps: true },
)

// A rider can have only one application waiting at a time.
shiftRequestSchema.index({ serviceman: 1 }, { unique: true, partialFilterExpression: { status: SHIFT_REQUEST_STATUS.PENDING } })

export const ShiftRequest = mongoose.model('ShiftRequest', shiftRequestSchema)