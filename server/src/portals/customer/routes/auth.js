import { Router } from 'express'
import argon2 from 'argon2'
import jwt from 'jsonwebtoken'
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { User, publicUser } from '../../../shared/models/User.js'
import { Otp } from '../../../shared/models/customerOtp.js'
import { sendOtp } from '../../../shared/services/sendOtp.js'
import { config, isProd, CITIES } from '../../../config/index.js'
import { asyncHandler, HttpError } from '../../../shared/utils/http.js'
import { endSession, loadUser, requireAuth, startSession } from '../../../shared/middleware/auth.js'
import { resolveCatalogVehicle } from '../../../shared/data/vehicles.js'
import { IDENTITY_COOKIE, identityCookieOptions, readGoogleIdentity } from './googleAuth.js'

const router = Router()
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store') // never let a browser or proxy reuse a signed-in answer after logout
  next()
})
router.use(loadUser)

const OTP_TTL_MS = 5 * 60 * 1000
const RESEND_MS = 30 * 1000
const WINDOW_MS = 60 * 60 * 1000
const MAX_SENDS_PER_WINDOW = 5
const MAX_ATTEMPTS = 5

// Short-lived proof that a new phone number was verified; only sent to /api/auth/*.
const REG_COOKIE = 'om_reg'
const REG_MAX_AGE_MS = 20 * 60 * 1000
const regCookieOptions = { httpOnly: true, sameSite: isProd ? 'none' : 'lax', secure: isProd, path: '/api/auth' }

const phoneField = z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number')
const toE164 = (p) => `+91${p}`
const otpDigest = (phone, code) => createHmac('sha256', config.jwtSecret).update(`${phone}:${code}`).digest()

/* ---------------- OTP ---------------- */

// Someone who came from "Sign in with Google" and then proved this phone number owns both: connect them.
async function linkGoogle(req, res, user) {
  const g = readGoogleIdentity(req)
  if (!g) return
  res.clearCookie(IDENTITY_COOKIE, identityCookieOptions)
  if (user.googleId) return
  const taken = await User.exists({ $or: [{ googleId: g.sub }, ...(user.email ? [] : [{ email: g.email }])] })
  if (taken) return
  user.googleId = g.sub
  if (!user.email) user.email = g.email
  await user.save()
}

router.post(
  '/otp/request',
  asyncHandler(async (req, res) => {
    const { phone: raw } = z.object({ phone: phoneField }).parse(req.body)
    const phone = toE164(raw)
    const now = Date.now()

    const prev = await Otp.findOne({ phone }).lean()
    const sameWindow = Boolean(prev) && now - prev.windowStart.getTime() < WINDOW_MS

    if (prev && now - prev.sentAt.getTime() < RESEND_MS) {
      const wait = Math.ceil((RESEND_MS - (now - prev.sentAt.getTime())) / 1000)
      throw new HttpError(429, `Please wait ${wait}s before requesting another code`)
    }
    if (sameWindow && prev.sendCount >= MAX_SENDS_PER_WINDOW) {
      throw new HttpError(429, 'Too many codes requested. Please try again in an hour')
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
    await Otp.updateOne(
      { phone },
      {
        $set: {
          codeHash: otpDigest(phone, code).toString('hex'),
          attempts: 0,
          sentAt: new Date(now),
          expiresAt: new Date(now + OTP_TTL_MS),
          purgeAt: new Date(now + WINDOW_MS),
          windowStart: sameWindow ? prev.windowStart : new Date(now),
          sendCount: sameWindow ? prev.sendCount + 1 : 1,
        },
      },
      { upsert: true },
    )
    await sendOtp(phone, code)
    res.json({ sent: true, resendIn: RESEND_MS / 1000, expiresIn: OTP_TTL_MS / 1000 })
  }),
)

router.post(
  '/otp/verify',
  asyncHandler(async (req, res) => {
    const { phone: raw, code } = z
      .object({ phone: phoneField, code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code') })
      .parse(req.body)
    const phone = toE164(raw)

    const rec = await Otp.findOne({ phone })
    if (!rec || rec.expiresAt.getTime() < Date.now()) {
      throw new HttpError(400, 'This code has expired. Please request a new one')
    }
    if (rec.attempts >= MAX_ATTEMPTS) throw new HttpError(429, 'Too many wrong attempts. Please request a new code')

    const expected = Buffer.from(rec.codeHash, 'hex')
    const given = otpDigest(phone, code)
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
      await Otp.updateOne({ phone }, { $inc: { attempts: 1 } })
      throw new HttpError(401, 'Incorrect code. Please try again')
    }
    await Otp.updateOne({ phone }, { $set: { expiresAt: new Date(0) } }) // a code works once

    const user = await User.findOne({ phone })
    if (user) {
      if (user.role !== 'customer') throw new HttpError(403, 'Please use staff sign in')
      await linkGoogle(req, res, user)
      startSession(res, user)
      return res.json({ isNew: false, user: publicUser(user) })
    }

    // Verified number with no account yet: allow registration for a short while.
    const token = jwt.sign({ phone, purpose: 'register' }, config.jwtSecret, { algorithm: 'HS256', expiresIn: '20m' })
    res.cookie(REG_COOKIE, token, { ...regCookieOptions, maxAge: REG_MAX_AGE_MS })
    res.json({ isNew: true, phone })
  }),
)

/* ---------------- Registration ---------------- */

const verifiedPhone = (req) => {
  try {
    const p = jwt.verify(req.cookies?.[REG_COOKIE], config.jwtSecret, { algorithms: ['HS256'] })
    return p.purpose === 'register' ? p.phone : null
  } catch {
    return null
  }
}

// Lets the registration page resume after a refresh.
router.get('/register/pending', (req, res) => {
  const g = readGoogleIdentity(req)
  res.json({ phone: verifiedPhone(req), google: g ? { name: g.name, email: g.email } : null })
})

const normalisePlate = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

const carInput = z.object({
  brandId: z.string().min(1),
  modelId: z.string().min(1),
  nickname: z.string().trim().max(30).default(''),
  plate: z
    .string()
    .transform(normalisePlate)
    .refine((p) => /^[A-Z0-9]{6,11}$/.test(p), 'Enter a valid car number'),
})

const addressInput = z.object({
  label: z.string().trim().min(1, 'Give this address a name').max(30),
  house: z.string().trim().min(1, 'Enter your house or flat number').max(60),
  building: z.string().trim().max(80).default(''),
  street: z.string().trim().min(2, 'Enter your street or locality').max(120),
  landmark: z.string().trim().max(80).default(''),
  pincode: z.string().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode'),
  city: z.enum(CITIES),
  location: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      accuracy: z.number().min(0).max(100000).optional(),
    })
    .optional(),
})

const registerInput = z.object({
  name: z.string().trim().min(2).max(80),
  car: carInput,
  address: addressInput,
})

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const phone = verifiedPhone(req)
    if (!phone) throw new HttpError(401, 'Your phone verification expired. Please verify your number again')

    const input = registerInput.parse(req.body)
    const g = readGoogleIdentity(req)
    if (g && (await User.exists({ $or: [{ googleId: g.sub }, { email: g.email }] }))) {
      throw new HttpError(409, 'This Google account is already registered. Please sign in with Google')
    }
    const vehicle = await resolveCatalogVehicle(input.car.brandId, input.car.modelId)
    if (!vehicle) throw new HttpError(400, 'Unknown car')

    try {
      const user = await User.create({
        name: input.name,
        phone,
        ...(g && { googleId: g.sub, email: g.email }),
        cars: [{ ...input.car, label: vehicle.label, category: vehicle.category, isDefault: true }],
        addresses: [{ ...input.address, isDefault: true }],
      })
      res.clearCookie(REG_COOKIE, regCookieOptions)
      res.clearCookie(IDENTITY_COOKIE, identityCookieOptions)
      startSession(res, user)
      res.status(201).json({ user: publicUser(user) })
    } catch (err) {
      if (err?.code === 11000) throw new HttpError(409, 'An account with this number already exists. Please sign in')
      throw err
    }
  }),
)

/* ---------------- Staff (admin) sign in: email + password, argon2 ---------------- */

const staffLogin = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(72),
})

// Verified against when the email is unknown so response time doesn't reveal which emails exist.
const DUMMY_HASH = await argon2.hash('not-a-real-password')

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = staffLogin.parse(req.body)
    const user = await User.findOne({ email: input.email, role: 'admin' })
    let ok = false
    try {
      ok = await argon2.verify(user?.passwordHash ?? DUMMY_HASH, input.password)
    } catch {
      ok = false
    }
    if (!user || !ok) throw new HttpError(401, 'Invalid email or password')
    startSession(res, user)
    res.json({ user: publicUser(user) })
  }),
)

// Ends this browser's session and every half-finished sign-up proof (phone verification, Google identity).
const clearAllAuthCookies = (res) => {
  endSession(res)
  res.clearCookie(REG_COOKIE, regCookieOptions)
  res.clearCookie(IDENTITY_COOKIE, identityCookieOptions)
}

router.post('/logout', (_req, res) => {
  clearAllAuthCookies(res)
  res.status(204).end()
})

// "Sign out everywhere": every session token issued so far stops working, on all devices.
router.post(
  '/logout-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } })
    clearAllAuthCookies(res)
    res.status(204).end()
  }),
)

router.get('/me', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }))

// Rename a saved car (empty nickname clears it).
router.patch(
  '/me/cars/:carId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { nickname } = z.object({ nickname: z.string().trim().max(30) }).parse(req.body)
    const car = req.user.cars.id(req.params.carId)
    if (!car) throw new HttpError(404, 'Car not found')
    car.nickname = nickname
    await req.user.save()
    res.json({ user: publicUser(req.user) })
  }),
)

// Add a saved car (first car becomes the default)
router.post(
  '/me/cars',
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = carInput.parse(req.body)
    if (req.user.cars.length >= 10) throw new HttpError(400, 'You can save up to 10 cars')
    const vehicle = await resolveCatalogVehicle(input.brandId, input.modelId)
    if (!vehicle) throw new HttpError(400, 'Unknown car')
    req.user.cars.push({ ...input, label: vehicle.label, category: vehicle.category, isDefault: req.user.cars.length === 0 })
    await req.user.save()
    res.status(201).json({ user: publicUser(req.user) })
  }),
)

// Add a saved address (first address becomes the default)
router.post(
  '/me/addresses',
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = addressInput.parse(req.body)
    if (req.user.addresses.length >= 10) throw new HttpError(400, 'You can save up to 10 addresses')
    req.user.addresses.push({ ...input, isDefault: req.user.addresses.length === 0 })
    await req.user.save()
    res.status(201).json({ user: publicUser(req.user) })
  }),
)

export default router