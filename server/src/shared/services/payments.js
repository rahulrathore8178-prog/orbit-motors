import { Booking } from '../models/Booking.js'
import { PAYMENT_HOLD_MINUTES } from '../../config/index.js'
import { refundPayment } from '../utils/razorpay.js'

/** Releases slots held by online bookings that were never paid. */
export const expireUnpaidBookings = () =>
  Booking.updateMany(
    {
      paymentMethod: 'online',
      paymentStatus: 'unpaid',
      status: 'pending',
      createdAt: { $lt: new Date(Date.now() - PAYMENT_HOLD_MINUTES * 60_000) },
    },
    {
      $set: { status: 'cancelled', stage: 'cancelled' },
      $push: { stageHistory: { stage: 'cancelled', at: new Date(), by: 'system', note: 'Payment not completed in time' } },
    },
  )

/** Full refund for a paid booking; leaves it as refund_pending if the provider call fails. */
export async function refundBooking(booking) {
  const refundable = booking.paymentStatus === 'paid' || booking.paymentStatus === 'refund_pending'
  if (!refundable || !booking.razorpayPaymentId) return booking
  try {
    const refund = await refundPayment(booking.razorpayPaymentId)
    return await Booking.findByIdAndUpdate(
      booking._id,
      { paymentStatus: 'refunded', razorpayRefundId: refund.id },
      { returnDocument: 'after' },
    )
  } catch (err) {
    console.error(`Refund failed for ${booking.code}:`, err.message)
    return await Booking.findByIdAndUpdate(booking._id, { paymentStatus: 'refund_pending' }, { returnDocument: 'after' })
  }
}

/** Idempotent: records a verified payment, confirms the booking, or refunds if the booking was already released. */
export async function settlePayment({ orderId, paymentId }) {
  const booking = await Booking.findOneAndUpdate(
    { razorpayOrderId: orderId, paymentStatus: 'unpaid' },
    { paymentStatus: 'paid', razorpayPaymentId: paymentId },
    { returnDocument: 'after' },
  )
  if (!booking) return { booking: await Booking.findOne({ razorpayOrderId: orderId }), refunded: false }

  if (booking.status === 'cancelled') return { booking: await refundBooking(booking), refunded: true }

  const confirmed = await Booking.findOneAndUpdate({ _id: booking._id, status: 'pending' }, { status: 'confirmed' }, { returnDocument: 'after' })
  return { booking: confirmed ?? booking, refunded: false }
}