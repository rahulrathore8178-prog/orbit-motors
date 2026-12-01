import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { User, publicUser } from '../../../shared/models/User.js'
import { asyncHandler, HttpError } from '../../../shared/utils/http.js'
import { endSession, loadUser, startSession } from '../../../shared/middleware/auth.js'

const router = Router()
router.use(loadUser)

const email = z.string().trim().toLowerCase().email().max(254)
const phone = z.string().trim().regex(/^\+?\d{10,13}$/, 'Enter a valid phone number')

const registerInput = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
  phone: phone.optional().or(z.literal('')),
})
const loginInput = z.object({ email, password: z.string().min(1).max(72) })

// Compared against when the email is unknown so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10)

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const input = registerInput.parse(req.body)
    const passwordHash = await bcrypt.hash(input.password, 10)
    try {
      const user = await User.create({ name: input.name, email: input.email, phone: input.phone ?? '', passwordHash })
      startSession(res, user)
      res.status(201).json({ user: publicUser(user) })
    } catch (err) {
      if (err?.code === 11000) throw new HttpError(409, 'An account with this email already exists')
      throw err
    }
  }),
)

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = loginInput.parse(req.body)
    const user = await User.findOne({ email: input.email })
    const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH)
    if (!user || !ok) throw new HttpError(401, 'Invalid email or password')
    startSession(res, user)
    res.json({ user: publicUser(user) })
  }),
)

router.post('/logout', (_req, res) => {
  endSession(res)
  res.status(204).end()
})

router.get('/me', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }))

export default router
