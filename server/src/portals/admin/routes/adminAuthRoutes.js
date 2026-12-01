import { Router } from 'express'
import bcrypt from 'bcrypt'
import rateLimit from 'express-rate-limit'
import { Admin } from '../models/Admin.js'
import { HttpError } from '../utils/httpError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { loginInput } from '../validation/auth.js'
import { clearSession, requirePortal, startSession } from '../auth/session.js'

const router = Router()
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12) // keeps timing equal for unknown emails

const adminLoginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false })

const publicAdmin = (a) => ({ id: a._id, name: a.name, email: a.email, role: 'admin' })

router.post(
    '/login',
    adminLoginLimiter,
    asyncHandler(async (req, res) => {
        const input = loginInput.parse(req.body)
        const admin = await Admin.findOne({ email: input.email, active: true }).select('+passwordHash')
        const ok = await bcrypt.compare(input.password, admin?.passwordHash ?? DUMMY_HASH)
        if (!admin || !ok) throw new HttpError(401, 'Invalid email or password')
        startSession(res, 'admin', admin)
        res.json({ user: publicAdmin(admin) })
    })
)

router.get('/me', requirePortal('admin'), (req, res) => res.json({ user: publicAdmin(req.auth.principal) }))

router.post('/logout', (_req, res) => {
    clearSession(res, 'admin')
    res.status(204).end()
})

export default router