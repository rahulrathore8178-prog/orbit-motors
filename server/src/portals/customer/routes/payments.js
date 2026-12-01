import { Router } from 'express'
import { z } from 'zod'
import { Booking } from '../../../shared/models/Booking.js'
import { config, paymentsEnabled } from '../../../config/index.js'
import { asyncHandler, HttpError } from '../../../shared/utils/http.js'
import { createOrder, verifyPaymentSignature, verifyWebhookSignature } from '../../../shared/utils/razorpay.js'
import { expireUnpaidBookings, settlePayment } from '../../../shared/services/payments.js'
import { publicView } from '../utils/views.js'

const router = Router()

const codeInput = z.object({ code: z.string().regex(/^OM-[A-Z2-9]{6}$/) })
const verifyInput = codeInput.extend({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(200),
})

function requirePayments() {
  if (!paymentsEnabled) throw new HttpError(503, 'Online payment is not available right now')
}

router.post(
  '/order',
  asyncHandler(async (req, res) => {
    requirePayments()
    const { code } = codeInput.parse(req.body)
    await expireUnpaidBookings()

    const booking = await Booking.findOne({ code })
    if (!booking) throw new HttpError(404, 'Booking not found')
    if (booking.paymentMethod !== 'online' || booking.paymentStatus !== 'unpaid' || booking.status !== 'pending') {
      throw new HttpError(409, 'This booking is not waiting for payment')
    }

    if (!booking.razorpayOrderId) {
      const order = await createOrder({ amountInr: booking.total, receipt: booking.code, notes: { code: booking.code } })
      booking.razorpayOrderId = order.id
      await booking.save()
    }

    res.json({
      orderId: booking.razorpayOrderId,
      amount: booking.total * 100,
      currency: 'INR',
      keyId: config.razorpayKeyId,
      description: `${booking.serviceName} \u2022 ${booking.carLabel}`,
      prefill: { name: booking.customerName, contact: booking.phone },
    })
  }),
)

router.post(
  '/verify',
  asyncHandler(async (req, res) => {
    requirePayments()
    const input = verifyInput.parse(req.body)
    const booking = await Booking.findOne({ code: input.code })
    if (!booking || booking.razorpayOrderId !== input.razorpay_order_id) throw new HttpError(404, 'Booking not found')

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
    if (refunded) {
      throw new HttpError(409, 'This booking expired before the payment completed. Your payment is being refunded.')
    }
    res.json(publicView(settled))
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
