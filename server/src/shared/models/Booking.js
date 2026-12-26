import mongoose from 'mongoose'
import { STAGE_LIST } from '../stages.js'

export const ACTIVE_STATUSES = ['pending', 'confirmed', 'completed']
export const BOOKING_STATUSES = [...ACTIVE_STATUSES, 'cancelled']
export const PAYMENT_METHODS = ['online', 'on_service']
export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded', 'refund_pending']

export const STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['cancelled'], // 'completed' is reached only through the customer's approval (see stages.js)
  completed: [],
  cancelled: [],
}

// One line per stage change: this is the service's saved timeline, shown in every portal.
const stageEntrySchema = new mongoose.Schema(
  {
    stage: { type: String, enum: STAGE_LIST, required: true },
    at: { type: Date, default: Date.now },
    by: { type: String, enum: ['customer', 'admin', 'rider', 'system'], default: 'system' },
    byName: String,
    note: { type: String, maxlength: 400 },
  },
  { _id: false },
)

const bookingSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    carKey: { type: String, required: true },
    carLabel: { type: String, required: true },
    carCategory: String,
    riderPayout: Number,
    serviceKey: { type: String, required: true },
    serviceName: { type: String, required: true },
    duration: { type: Number, required: true },
    city: { type: String, required: true },
    date: { type: String, required: true },
    slotId: { type: String, required: true },
    slotLabel: { type: String, required: true },
    address: { type: String, required: true },
    customerName: { type: String, required: true },
    phone: { type: String, required: true },
    price: { type: Number, required: true },
    fee: { type: Number, required: true },
    total: { type: Number, required: true },
    status: { type: String, enum: BOOKING_STATUSES, default: 'pending' },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'on_service' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },
    razorpayOrderId: { type: String, index: true, sparse: true },
    razorpayPaymentId: String,
    razorpayRefundId: String,
    paidAt: Date,
    // Part of `total` paid from the Orbit wallet; the rest is paid online or in cash.
    walletAmount: { type: Number, default: 0 },
    staleOrderIds: { type: [String], default: undefined }, // online orders replaced when the amount due changed
    // Someone's promo code used on this wash, and whose it is.
    promoCode: String,
    referrer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    // How the customer actually paid, written by the server (never the browser) when the payment is confirmed.
    //   paymentMode  : upi | credit_card | debit_card | card | netbanking | wallet | emi | paylater | cash | online (provider gave no detail)
    //   paymentDetail: e.g. "name@okaxis", "Visa ••4242", "HDFC Bank", "Paytm"
    paymentMode: { type: String, enum: ['upi', 'credit_card', 'debit_card', 'card', 'netbanking', 'wallet', 'emi', 'paylater', 'cash', 'online', 'orbit_wallet'] },
    paymentDetail: String,
    cashDisputed: { type: Boolean, default: false }, // rider said the cash never arrived
    jobCode: String,
    servicemanName: String,
    jobStatus: String, // legacy mirror, no longer written; read `stage` instead

    // The single source of truth for where the service is. Changed only through stageService.advanceStage().
    stage: { type: String, enum: STAGE_LIST, default: 'booked', index: true },
    stageHistory: { type: [stageEntrySchema], default: [] },
    reworkCount: { type: Number, default: 0 },

    // What was promised, frozen at booking time so later edits to the service don't change it.
    serviceSnapshot: {
      includes: { type: [String], default: [] }, // promised to the customer (shown in every portal)
      riderInstructions: { type: [String], default: [] }, // the rider's working checklist (rider + admin)
    },
  },
  { timestamps: true },
)

// Slot capacity is decided by free riders (see services/availability.js), so a slot can hold several bookings.
// db.js runs syncIndexes(), which drops the old one-per-slot unique index.
bookingSchema.index({ city: 1, date: 1 })

export const Booking = mongoose.model('Booking', bookingSchema)