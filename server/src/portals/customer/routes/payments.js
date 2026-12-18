import { Router } from 'express'
import { z } from 'zod'
import { Booking } from '../../../shared/models/Booking.js'
import { config, paymentsEnabled } from '../../../config/index.js'
import { asyncHandler, HttpError } from '../../../shared/utils/http.js'
import { createOrder, verifyPaymentSignature, verifyWebhookSignature } from '../../../shared/utils/razorpay.js'
import { expireUnpaidBookings, reconcilePayment, settlePayment } from '../../../shared/services/payments.js'
import { advanceStage } from '../../../shared/services/stageServices.js'
import { loadUser, requireAuth } from '../../../shared/middleware/auth.js'
import { viewOne } from '../../../shared/views/bookingView.js'
import { PAYABLE_STAGES } from '../../../shared/stages.js'
import { amountDue, applyWallet, completeWithWallet } from '../../../shared/services/wallet.js'
import { withLock } from '../../../shared/utils/lock.js'

const router = Router()
router.use(loadUser, requireAuth)

const codeInput = z.object({ code: z.string().regex(/^OM-[A-Z2-9]{6}$/) })
const verifyInput = codeInput.extend({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(200),
})

function requirePayments() {
  if (!paymentsEnabled) throw new HttpError(503, 'Online payment is not available right now. You can pay in cash.')
}

async function ownBooking(req, code) {
  const booking = await Booking.findOne({ code, user: req.user._id })
  if (!booking) throw new HttpError(404, 'Booking not found')
  return booking
}

router.post(
  '/order',
  asyncHandler(async (req, res) => {
    requirePayments()
    const { code, useWallet } = codeInput.extend({ useWallet: z.boolean().default(false) }).parse(req.body)
    await expireUnpaidBookings()

    // Locked per booking so two taps (or two tabs) can't create two payable orders.
    const result = await withLock(`pay:${code}`, async () => {
      // An earlier attempt may already have gone through: never charge twice.
      let booking = await reconcilePayment(await ownBooking(req, code))
      if (booking.paymentStatus === 'paid') return { paid: true, booking: await viewOne(booking, 'customer') }

      const legacyPrepay = booking.stage === 'booked' && booking.paymentMethod === 'online' && booking.status === 'pending'
      if (booking.paymentStatus !== 'unpaid' || !(PAYABLE_STAGES.includes(booking.stage) || legacyPrepay)) {
        throw new HttpError(409, 'This booking is not waiting for payment')
      }

      // Switching from cash to online takes the "confirm cash" button away from the rider first.
      if (booking.stage === 'awaiting_cash') {
        ; ({ booking } = await advanceStage({
          bookingCode: code,
          to: 'awaiting_payment',
          from: ['awaiting_cash'],
          actor: { type: 'customer', name: req.user.name },
          note: 'Switched to online payment',
        }))
      }

      // Wallet share first; only the remainder goes to Razorpay. (Old prepay bookings pay in full.)
      if (!legacyPrepay) {
        booking = await applyWallet(booking, useWallet)
        if (amountDue(booking) === 0) {
          const done = await completeWithWallet(booking, { type: 'customer', name: req.user.name })
          return { paid: true, booking: await viewOne(done, 'customer') }
        }
      }

      if (!booking.razorpayOrderId) {
        const order = await createOrder({ amountInr: amountDue(booking), receipt: booking.code, notes: { code: booking.code } })
        booking.razorpayOrderId = order.id
        await booking.save()
      }

      return {
        orderId: booking.razorpayOrderId,
        amount: amountDue(booking) * 100,
        currency: 'INR',
        keyId: config.razorpayKeyId,
        description: `${booking.serviceName} • ${booking.carLabel}`,
        prefill: { name: booking.customerName, contact: booking.phone, email: req.user.email },
      }
    })
    res.json(result)
  }),
)

router.post(
  '/verify',
  asyncHandler(async (req, res) => {
    requirePayments()
    const input = verifyInput.parse(req.body)
    const booking = await ownBooking(req, input.code)
    const knownOrder = [booking.razorpayOrderId, ...(booking.staleOrderIds ?? [])].includes(input.razorpay_order_id)
    if (!knownOrder) throw new HttpError(404, 'Booking not found')

    const valid = verifyPaymentSignature({
      orderId: input.razorpay_order_id,
      paymentId: input.razorpay_payment_id,
      signature: input.razorpay_signature,
    })
    if (!valid) throw new HttpError(400, 'Payment could not be verified')

    const { booking: settled, refunded } = await settlePayment({
      orderId: input.razorpay_order_id,
      paymentId: input.razorpay_payment_id,
    })
    if (refunded) throw new HttpError(409, 'This booking was already closed. Your online payment is being refunded.')
    res.json(await viewOne(settled, 'customer'))
  }),
)

/** "Did my payment go through?" Called when the customer comes back after leaving the payment screen. */
router.post(
  '/sync',
  asyncHandler(async (req, res) => {
    const { code } = codeInput.parse(req.body)
    let booking = await ownBooking(req, code)
    if (paymentsEnabled) booking = await reconcilePayment(booking)
    res.json(await viewOne(booking, 'customer'))
  }),
)

/** Backup for when the customer closes the tab after paying; requires RAZORPAY_WEBHOOK_SECRET. */
export const webhookHandler = asyncHandler(async (req, res) => {
  const raw = req.body
  if (!Buffer.isBuffer(raw) || !verifyWebhookSignature(raw, req.get('x-razorpay-signature'))) {
    throw new HttpError(400, 'Invalid signature')
  }
  const event = JSON.parse(raw.toString('utf8'))
  const payment = event?.payload?.payment?.entity
  if ((event.event === 'payment.captured' || event.event === 'order.paid') && payment?.order_id && payment?.id) {
    await settlePayment({ orderId: payment.order_id, paymentId: payment.id })
  }
  res.json({ ok: true })
})

export default router