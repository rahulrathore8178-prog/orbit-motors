import { Booking } from '../models/Booking.js'
import { Job } from '../models/Job.js'
import { PAYMENT_HOLD_MINUTES } from '../../config/index.js'
import { capturePayment, fetchOrderPayments, refundPayment } from '../utils/razorpay.js'
import { PAYABLE_STAGES } from '../stages.js'
import { stagePatch } from './stageServices.js'

/** Releases slots held by old prepay-at-booking orders that were never paid. New bookings pay after the work. */
export const expireUnpaidBookings = () =>
  Booking.updateMany(
    {
      paymentMethod: 'online',
      paymentStatus: 'unpaid',
      status: 'pending',
      stage: 'booked',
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

const approveJob = (bookingCode) =>
  Job.updateOne({ bookingCode, status: { $ne: 'approved' } }, { $set: { status: 'approved', settledAt: new Date() } })

/**
 * Records a verified online payment. Safe to call any number of times (checkout callback, webhook and
 * status check can all report the same payment).
 *  - approved work waiting for money -> paid AND completed in one atomic write (no rider step for online)
 *  - already paid in cash, or cancelled -> the online money is returned
 */
export async function settlePayment({ orderId, paymentId }) {
  const paid = { paymentStatus: 'paid', paymentMethod: 'online', razorpayPaymentId: paymentId, paidAt: new Date(), cashDisputed: false }

  const finished = await Booking.findOneAndUpdate(
    { razorpayOrderId: orderId, paymentStatus: 'unpaid', stage: { $in: PAYABLE_STAGES } },
    stagePatch({ to: 'completed', actor: { type: 'system' }, note: 'Online payment verified', set: paid }),
    { returnDocument: 'after' },
  )
  if (finished) {
    await approveJob(finished.code)
    return { booking: finished, refunded: false }
  }

  // Older prepay bookings: paid before the work was approved.
  const prepaid = await Booking.findOneAndUpdate(
    { razorpayOrderId: orderId, paymentStatus: 'unpaid' },
    paid,
    { returnDocument: 'after' },
  )
  if (prepaid) {
    if (prepaid.status === 'cancelled') return { booking: await refundBooking(prepaid), refunded: true }
    const confirmed = await Booking.findOneAndUpdate({ _id: prepaid._id, status: 'pending' }, { status: 'confirmed' }, { returnDocument: 'after' })
    return { booking: confirmed ?? prepaid, refunded: false }
  }

  const booking = await Booking.findOne({ razorpayOrderId: orderId })

  if (!booking) {
    // Paid on an order for an outdated amount (wallet choice changed afterwards): give the money back.
    const stale = await Booking.findOne({ staleOrderIds: orderId })
    if (stale) await refundPayment(paymentId).catch((err) => console.error(`Stale order refund failed for ${stale.code} (${paymentId}):`, err.message))
    return { booking: stale, refunded: Boolean(stale) }
  }
  
  // The customer paid twice (cash confirmed while a checkout was still open): give the online money back.
  if (booking.paymentStatus === 'paid' && !booking.razorpayPaymentId) {
    await refundPayment(paymentId).catch((err) => console.error(`Duplicate refund failed for ${booking.code} (${paymentId}):`, err.message))
    return { booking, refunded: true }
  }
  if (booking.stage === 'completed') await approveJob(booking.code) // heals a half-finished earlier attempt
  return { booking, refunded: false }
}

/**
 * Asks Razorpay whether an order was paid. Covers a customer who closed the app or lost the network
 * after paying. Never throws: if Razorpay can't be reached the booking is simply returned unchanged.
 */
export async function reconcilePayment(booking) {
  if (!booking?.razorpayOrderId || booking.paymentStatus !== 'unpaid') return booking
  try {
    const { items = [] } = await fetchOrderPayments(booking.razorpayOrderId)
    let payment = items.find((p) => p.status === 'captured')
    const held = !payment && items.find((p) => p.status === 'authorized')
    if (held) payment = await capturePayment(held.id, held.amount)
    if (payment?.status !== 'captured') return booking
    return (await settlePayment({ orderId: booking.razorpayOrderId, paymentId: payment.id })).booking ?? booking
  } catch (err) {
    console.error(`Payment check failed for ${booking.code}:`, err.message)
    return booking
  }
}