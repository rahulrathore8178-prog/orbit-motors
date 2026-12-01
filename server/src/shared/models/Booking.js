import mongoose from 'mongoose'

export const ACTIVE_STATUSES = ['pending', 'confirmed', 'completed']
export const BOOKING_STATUSES = [...ACTIVE_STATUSES, 'cancelled']
export const PAYMENT_METHODS = ['online', 'on_service']
export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded', 'refund_pending']

export const STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
}

const bookingSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    carKey: { type: String, required: true },
    carLabel: { type: String, required: true },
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
    jobCode: String,
    servicemanName: String,
    jobStatus: String,
  },
  { timestamps: true },
)

// One active booking per city/date/slot; cancelled bookings free the slot.
bookingSchema.index(
  { city: 1, date: 1, slotId: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ACTIVE_STATUSES } } },
)

export const Booking = mongoose.model('Booking', bookingSchema)
