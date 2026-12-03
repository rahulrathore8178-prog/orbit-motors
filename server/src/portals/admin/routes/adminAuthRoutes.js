// src/portals/admin/auth.js
import { Router } from 'express'
import { createHash, timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcrypt'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import { Admin } from '../models/Admin.js'
import { HttpError, asyncHandler } from '../../../shared/utils/http.js'
import { endAdminSession, publicAdmin, requireAdmin, startAdminSession } from '../auth/session.js'

const router = Router()

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12) // keeps timing equal for unknown emails

// Only failed logins count towards the limit, so normal use never gets locked out.
const loginLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Try again in a few minutes.' },
})
const registerLimiter = rateLimit({
    windowMs: 60 * 60_000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Try again later.' },
})

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(120)

const loginInput = z.object({
    email,
    password: z.string().min(1, 'Enter your password').max(72),
})

const registerInput = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
    email,
    // bcrypt only uses the first 72 bytes, so cap there.
    password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password is too long'),
    registrationCode: z.string().min(1, 'Enter the registration code').max(200),
})

const sha = (s) => createHash('sha256').update(s).digest()
const codeMatches = (given, expected) => timingSafeEqual(sha(given), sha(expected))

router.post(
    '/register',
    registerLimiter,
    asyncHandler(async (req, res) => {
        const input = registerInput.parse(req.body)

        // TODO(superadmin): replace the shared code with invites created by a superadmin.
        const expected = process.env.ADMIN_REGISTRATION_CODE
        console.log('Admin registration code:', expected)
        if (!expected) throw new HttpError(403, 'Admin registration is disabled')
        if (!codeMatches(input.registrationCode, expected)) throw new HttpError(403, 'Invalid registration code')

        const passwordHash = await bcrypt.hash(input.password, 12)
        let admin
        try {
            admin = await Admin.create({ name: input.name, email: input.email, passwordHash })
        } catch (err) {
            if (err?.code === 11000) throw new HttpError(409, 'An admin with this email already exists. Try signing in.')
            throw err
        }

        startAdminSession(res, admin)
        res.status(201).json({ user: publicAdmin(admin) })
    }),
)

router.post(
    '/login',
    loginLimiter,
    asyncHandler(async (req, res) => {
        const input = loginInput.parse(req.body)
        const admin = await Admin.findOne({ email: input.email, active: { $ne: false } }).select('+passwordHash')
        const ok = await bcrypt.compare(input.password, admin?.passwordHash ?? DUMMY_HASH)
        if (!admin || !ok) throw new HttpError(401, 'Invalid email or password')

        startAdminSession(res, admin)
        res.json({ user: publicAdmin(admin) })
    }),
)

router.get('/me', requireAdmin, (req, res) => res.json({ user: publicAdmin(req.admin) }))

router.post('/logout', (_req, res) => {
    endAdminSession(res)
    res.status(204).end()
})

export default router