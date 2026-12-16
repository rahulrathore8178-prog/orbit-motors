import mongoose from 'mongoose';
import { WITHDRAWAL_STATUS } from '../../config/rider.js';

const withdrawalSchema = new mongoose.Schema(
    {
        serviceman: { type: mongoose.Schema.Types.ObjectId, ref: 'Serviceman', required: true },
        amount: { type: Number, required: true, min: 1 },
        status: { type: String, enum: Object.values(WITHDRAWAL_STATUS), default: WITHDRAWAL_STATUS.PENDING },
        decidedBy: String, // admin name
        decidedAt: Date,
        note: { type: String, trim: true, maxlength: 200 }, // admin's reason when rejecting
    },
    { timestamps: true }
);

// One open request per rider, enforced by the database so two quick taps can never both get through.
withdrawalSchema.index({ serviceman: 1 }, { unique: true, partialFilterExpression: { status: WITHDRAWAL_STATUS.PENDING } });
withdrawalSchema.index({ status: 1, createdAt: -1 });

export const Withdrawal = mongoose.model('Withdrawal', withdrawalSchema);