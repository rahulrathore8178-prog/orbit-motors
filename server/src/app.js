import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { ZodError } from 'zod'
import { config } from './config.js'
import { HttpError } from './utils/http.js'
import authRoutes from './routes/auth.js'
import adminRoutes from './routes/admin.js'
import paymentRoutes, { webhookHandler } from './routes/payments.js'
import catalogRoutes from './routes/catalog.js'
import bookingRoutes from './routes/bookings.js'

const limiter = (windowMs, limit) => rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false })

export function createApp() {
  const app = express()

  app.use(helmet())
  app.use(cors({ origin: config.clientOrigin, credentials: true }))
  // The webhook signature is computed over the raw bytes, so it must bypass JSON parsing.
  app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '100kb' }), webhookHandler)
  app.use(express.json({ limit: '10kb' }))
  app.use(cookieParser())

  app.get('/api/health', (_req, res) => res.json({ ok: true }))
  app.use('/api', catalogRoutes)
  app.use(['/api/auth/login', '/api/auth/register'], limiter(15 * 60_000, 30))
  app.use('/api/auth', authRoutes)
  app.use('/api/bookings', limiter(60_000, 30))
  app.use('/api/bookings', bookingRoutes)
  app.use('/api/payments', limiter(60_000, 30))
  app.use('/api/payments', paymentRoutes)
  app.use('/api/admin', limiter(60_000, 120))
  app.use('/api/admin', adminRoutes)

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })) })
    }
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' })
    if (err instanceof HttpError || (err.status && err.status < 500)) {
      return res.status(err.status).json({ error: err.message })
    }
    console.error(err)
    res.status(500).json({ error: 'Something went wrong' })
  })

  return app
}
