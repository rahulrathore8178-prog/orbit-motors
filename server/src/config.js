import { randomBytes } from 'node:crypto'

export const isProd = process.env.NODE_ENV === 'production'

let jwtSecret = process.env.JWT_SECRET
if (!jwtSecret) {
  if (isProd) throw new Error('JWT_SECRET is required in production')
  jwtSecret = randomBytes(32).toString('hex')
  console.warn('JWT_SECRET is not set; using a temporary secret. Logins reset on restart.')
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/orbit-motors',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret,
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  razorpayApiUrl: process.env.RAZORPAY_API_URL || 'https://api.razorpay.com/v1',
}

export const paymentsEnabled = Boolean(config.razorpayKeyId && config.razorpayKeySecret)

// Unpaid online bookings release their slot after this long.
export const PAYMENT_HOLD_MINUTES = 15

export const TIMEZONE = 'Asia/Kolkata'
export const DOORSTEP_FEE = 49
export const BOOKING_WINDOW_DAYS = 7

export const CITIES = ['Delhi NCR', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Pune', 'Chennai']

export const SLOTS = [
  { id: 's1', label: '09:00 AM', minutes: 9 * 60 },
  { id: 's2', label: '10:30 AM', minutes: 10 * 60 + 30 },
  { id: 's3', label: '12:00 PM', minutes: 12 * 60 },
  { id: 's4', label: '02:30 PM', minutes: 14 * 60 + 30 },
  { id: 's5', label: '04:00 PM', minutes: 16 * 60 },
  { id: 's6', label: '05:30 PM', minutes: 17 * 60 + 30 },
  { id: 's7', label: '07:00 PM', minutes: 19 * 60 },
]
