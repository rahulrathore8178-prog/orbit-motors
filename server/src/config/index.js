// Environment settings for every portal, plus the booking constants shared by customer and admin.
// Rider-only constants (job statuses, staff roles) live in ./rider.js.
import { randomBytes } from 'node:crypto'

export const isProd = process.env.NODE_ENV === 'production'

// Required in production; a throwaway value in development so a fresh checkout still boots.
const secret = (name) => {
  if (process.env[name]) return process.env[name]
  if (isProd) throw new Error(`${name} is required in production`)
  console.warn(`${name} is not set; using a temporary secret. Logins reset on restart.`)
  return randomBytes(32).toString('hex')
}

const port = Number(process.env.PORT) || 4000

// Frontend origins allowed to call this API (CORS, CSRF check, Google callback).
// Each entry is cleaned to a bare origin, so "https://site.app/" or "https://site.app/login" still match.
// Outside production the local Vite dev server is always allowed, so a deployed-only CLIENT_ORIGIN
// can never lock you out of localhost.
function allowedOrigins() {
  const clean = (o) => {
    try {
      const url = new URL(o.trim())
      // The local Vite dev server speaks plain http. An https://localhost address can never work, so fix it.
      if (!isProd && url.protocol === 'https:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')) url.protocol = 'http:'
      return url.origin
    } catch {
      return null
    }
  }
  const fromEnv = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,https://orbit-motors.vercel.app')
    .split(',')
    .map(clean)
    .filter(Boolean)
  const dev = isProd ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']
  // A configured Google callback URL lives on the frontend site, so that site is allowed too.
  const callback = process.env.GOOGLE_CALLBACK_URL ? [clean(process.env.GOOGLE_CALLBACK_URL)].filter(Boolean) : []
  return [...new Set([...fromEnv, ...dev, ...callback])]
}

export const config = {
  port,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/orbit-motors',
  clientOrigins: allowedOrigins(),
  // Number of reverse proxies in front of the API; needed for correct client IPs in rate limiting.
  trustProxy: Number(process.env.TRUST_PROXY) || 0,

  // Customer + admin: cookie session
  jwtSecret: secret('JWT_SECRET'),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  razorpayApiUrl: process.env.RAZORPAY_API_URL || 'https://api.razorpay.com/v1',

  // Sign in with Google (customers). callbackUrl is optional; see routes/googleAuth.js for how it is resolved.
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl: process.env.GOOGLE_CALLBACK_URL || '',
  },

  // Rider: bearer access token + rotating refresh token
  rider: {
    jwt: {
      accessSecret: secret('JWT_ACCESS_SECRET'),
      refreshSecret: secret('JWT_REFRESH_SECRET'),
      accessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
      refreshExpiresDays: Number(process.env.JWT_REFRESH_EXPIRES_DAYS) || 30,
    },
    otpMode: process.env.OTP_MODE || 'dev', // 'dev' | 'firebase'
    firebase: {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      // .env stores newlines as \n; turn them back into real newlines
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    },
    storage: {
      provider: process.env.STORAGE_PROVIDER || 'local', // 'local' | 'gdrive'
      publicBaseUrl: process.env.PUBLIC_BASE_URL || `http://localhost:${port}`,
    },
  },
}

// Safety net: the dev OTP shortcut must never reach production.
if (isProd && config.rider.otpMode === 'dev') {
  throw new Error('OTP_MODE=dev is not allowed when NODE_ENV=production')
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