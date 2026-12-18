import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { ZodError } from 'zod'
import { config } from './config/index.js'
import { HttpError } from './shared/utils/http.js'
// customer site
import catalogRoutes from './portals/customer/routes/catalog.js'
import authRoutes from './portals/customer/routes/auth.js'
import googleAuthRoutes from './portals/customer/routes/googleAuth.js'
import bookingRoutes from './portals/customer/routes/bookings.js'
import paymentRoutes, { webhookHandler } from './portals/customer/routes/payments.js'
import walletRoutes from './portals/customer/routes/wallet.js'
// admin panel
import adminRoutes from './portals/admin/routes.js'
// rider (serviceman) app
import riderRoutes from './portals/rider/index.js'
import { UPLOAD_ROOT } from './portals/rider/services/storage/localProvider.js'
import mediaRoutes from './shared/mediaRoutes.js'

const limiter = (windowMs, limit) => rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false })

export function createApp() {
  const app = express()

  if (config.trustProxy) app.set('trust proxy', config.trustProxy)
  app.use(helmet())
  app.use(cors({ origin: config.clientOrigins, credentials: true }))
  // The webhook signature is computed over the raw bytes, so it must bypass JSON parsing.
  app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '100kb' }), webhookHandler)
  app.use(express.json({ limit: '10kb' }))
  app.use(cookieParser())

  // Dev-only photo storage; the app (on another origin) loads these as images.
  if (config.rider.storage.provider === 'local') {
    app.use('/uploads', express.static(UPLOAD_ROOT, { setHeaders: (res) => res.set('Cross-Origin-Resource-Policy', 'cross-origin') }))
  }

  app.get('/api/health', (_req, res) => res.json({ ok: true }))

  app.use((req, _res, next) => {
    console.log(
      `[REQ] ${req.method} ${req.originalUrl} host=${req.headers.host} origin=${req.headers.origin || '-'} proto=${req.headers['x-forwarded-proto'] || req.protocol}`
    );
    next();
  });

  app.use('/api/media', mediaRoutes)

  // customer site
  app.use('/api', catalogRoutes)
  app.use('/api/auth/register', limiter(15 * 60_000, 30))
  app.use('/api/auth/google', limiter(15 * 60_000, 60), googleAuthRoutes)
  app.use('/api/auth', authRoutes)
  app.use('/api/bookings', limiter(60_000, 30))
  app.use('/api/bookings', bookingRoutes)
  app.use('/api/payments', limiter(60_000, 30))
  app.use('/api/payments', paymentRoutes)
  app.use('/api/wallet', limiter(60_000, 60), walletRoutes)

  // admin panel
  app.use('/api/admin', limiter(60_000, 120))
  app.use('/api/admin', adminRoutes)

  // rider app (has its own error handling and response format)
  app.use('/api/rider', riderRoutes)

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