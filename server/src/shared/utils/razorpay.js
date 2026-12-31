import { createHmac, timingSafeEqual } from 'node:crypto'
import { config } from '../../config/index.js'
import { HttpError } from './http.js'

async function call(method, path, body) {
  const auth = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64')
  const res = await fetch(`${config.razorpayApiUrl}${path}`, {
    method,
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10_000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error('Razorpay error', res.status, data?.error?.description)
    if (res.status === 401) console.error('Razorpay rejected the API keys. In the server folder, run: npm run check:razorpay')
    throw new HttpError(502, 'The payment provider could not process this request. Please try again.')
  }
  return data
}

export const createOrder = ({ amountInr, receipt, notes }) => {
  const amount = amountInr * 100
  if (!Number.isSafeInteger(amount) || amount < 100) {
    throw new HttpError(400, 'Payment amount must be at least INR 1.')
  }
  return call('POST', '/orders', {
    amount,
    currency: 'INR',
    receipt,
    notes,
    payment: { capture: 'automatic', capture_options: { automatic_expiry_period: 12 } },
  })
}

export const refundPayment = (paymentId) => call('POST', `/payments/${encodeURIComponent(paymentId)}/refund`, { speed: 'normal' })

export const fetchPayment = (paymentId) => call('GET', `/payments/${encodeURIComponent(paymentId)}`)

export const fetchOrderPayments = (orderId) => call('GET', `/orders/${encodeURIComponent(orderId)}/payments`)

export const capturePayment = (paymentId, amountPaise) =>
  call('POST', `/payments/${encodeURIComponent(paymentId)}/capture`, { amount: amountPaise, currency: 'INR' })

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a))
  const y = Buffer.from(String(b))
  return x.length === y.length && timingSafeEqual(x, y)
}

const hmacHex = (secret, payload) => createHmac('sha256', secret).update(payload).digest('hex')

export const verifyPaymentSignature = ({ orderId, paymentId, signature }) =>
  safeEqual(hmacHex(config.razorpayKeySecret, `${orderId}|${paymentId}`), signature)

export const verifyWebhookSignature = (rawBody, signature) =>
  Boolean(config.razorpayWebhookSecret) && safeEqual(hmacHex(config.razorpayWebhookSecret, rawBody), signature ?? '')