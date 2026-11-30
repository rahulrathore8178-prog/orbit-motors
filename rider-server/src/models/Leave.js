import mongoose from 'mongoose';
import { LEAVE_STATUS } from '../config/constants.js';

const leaveSchema = new mongoose.Schema(
  {
    serviceman: { type: mongoose.Schema.Types.ObjectId, ref: 'Serviceman', required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 200 },
    status: { type: String, enum: Object.values(LEAVE_STATUS), default: LEAVE_STATUS.SCHEDULED },
    cancelledAt: Date,
  },
  { timestamps: true }
);

leaveSchema.index({ status: 1, startDate: 1, endDate: 1 });

export const Leave = mongoose.model('Leave', leaveSchema);
