import { Router } from 'express'
import { z } from 'zod'
import { User, publicUser } from '../../../shared/models/User.js'
import { CITIES } from '../../../config/index.js'
import { asyncHandler, HttpError } from '../../../shared/utils/http.js'
import { endSession, loadUser, requireAuth, startSession } from '../../../shared/middleware/auth.js'
import { resolveCatalogVehicle } from '../../../shared/services/vehicleCatalog.js'
import { IDENTITY_COOKIE, identityCookieOptions, readGoogleIdentity } from './googleAuth.js'

/*
 * Customer auth is Google-only. Sign-in itself lives in googleAuth.js (GET /api/auth/google and /callback).
 * This router handles what happens after: finishing registration, the session, and the customer profile.
 */

const router = Router()
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store') // never let a browser or proxy reuse a signed-in answer after logout
  next()
})
router.use(loadUser)

const phoneField = z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number')
const toE164 = (p) => `+91${p}`

/* ---------------- Registration (after Google) ---------------- */

// Lets the registration page resume after a refresh: who Google said this person is, or null.
router.get('/register/pending', (req, res) => {
  const g = readGoogleIdentity(req)
  res.json({ google: g ? { name: g.name, email: g.email } : null })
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
  phone: phoneField,
  car: carInput,
  address: addressInput,
})

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const g = readGoogleIdentity(req)
    if (!g) throw new HttpError(401, 'Your Google sign-in expired. Please continue with Google again')

    const input = registerInput.parse(req.body)
    if (await User.exists({ $or: [{ googleId: g.sub }, { email: g.email }] })) {
      throw new HttpError(409, 'This Google account is already registered. Please sign in with Google')
    }
    const vehicle = await resolveCatalogVehicle(input.car.brandId, input.car.modelId)
    if (!vehicle) throw new HttpError(400, 'Unknown car')

    try {
      const user = await User.create({
        name: input.name,
        email: g.email, // always the Google-verified address, never taken from the request body
        googleId: g.sub,
        phone: toE164(input.phone),
        cars: [{ ...input.car, label: vehicle.label, category: vehicle.category, isDefault: true }],
        addresses: [{ ...input.address, isDefault: true }],
      })
      res.clearCookie(IDENTITY_COOKIE, identityCookieOptions)
      startSession(res, user)
      res.status(201).json({ user: publicUser(user) })
    } catch (err) {
      if (err?.code === 11000) throw new HttpError(409, 'This Google account is already registered. Please sign in with Google')
      throw err
    }
  }),
)

/* ---------------- Session ---------------- */

// Ends this browser's session and any half-finished Google sign-up.
const clearAllAuthCookies = (res) => {
  endSession(res)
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

/* ---------------- Customer profile ---------------- */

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