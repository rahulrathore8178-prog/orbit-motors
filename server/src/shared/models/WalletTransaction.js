import mongoose from 'mongoose'

// The customer's Orbit wallet ledger. No balance is stored: it is always the sum of these rows.
const schema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['credit', 'debit'], required: true },
    reason: { type: String, enum: ['referral', 'wash'], required: true },
    amount: { type: Number, required: true, min: 1 },
    bookingCode: { type: String, required: true },
    friend: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // referral rows only
    friendName: String,
    at: { type: Date, default: Date.now },
})

schema.index({ user: 1, at: -1 })
schema.index({ reason: 1, bookingCode: 1 }, { unique: true }) // one credit and one debit per booking, ever
schema.index({ friend: 1 }, { unique: true, partialFilterExpression: { friend: { $type: 'objectId' } } }) // one reward per new customer

export const WalletTransaction = mongoose.model('WalletTransaction', schema)