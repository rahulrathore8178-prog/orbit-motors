import mongoose from 'mongoose'

const schema = new mongoose.Schema({
    serviceman: { type: mongoose.Schema.Types.ObjectId, ref: 'Serviceman', required: true },
    jobCode: { type: String, required: true },
    amount: { type: Number, default: 100 },
    appliedJob: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', default: null },
}, { timestamps: true })
schema.index({ serviceman: 1, jobCode: 1 }, { unique: true })

export const Penalty = mongoose.model('Penalty', schema)