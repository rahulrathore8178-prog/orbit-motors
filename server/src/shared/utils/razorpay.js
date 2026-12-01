import { createHmac, timingSafeEqual } from 'node:crypto'
import { config } from '../../config/index.js'
import { HttpError } from './http.js'

async function post(path, body) {
  const auth = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64')
  const res = await fetch(`${config.razorpayApiUrl}${path}`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error('Razorpay error', res.status, data?.error?.description)
    throw new HttpError(502, 'The payment provider could not process this request. Please try again.')
  }
  return data
}

export const createOrder = ({ amountInr, receipt, notes }) =>
  post('/orders', { amount: amountInr * 100, currency: 'INR', receipt, notes })

export const refundPayment = (paymentId) => post(`/payments/${encodeURIComponent(paymentId)}/refund`, { speed: 'normal' })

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
