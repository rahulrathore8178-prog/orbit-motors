// src/shared/auth/adminSession.js
import jwt from 'jsonwebtoken'
import { config, isProd } from '../../../config/index.js'
import { Admin } from '../models/Admin.js'
import { HttpError } from '../../../shared/utils/http.js'

const COOKIE = 'om_admin'
const TTL_MS = 8 * 60 * 60 * 1000 // 8 hours
const ISSUER = 'orbit-motors'
const AUDIENCE = 'admin'

// Read lazily so dotenv has already run. In production JWT_ADMIN_SECRET is required;
// in dev we fall back to the customer secret (the "admin" audience still keeps the tokens separate).
function secret() {
    const s = process.env.JWT_ADMIN_SECRET || (!isProd ? config.jwtSecret : undefined)
    if (!s) throw new Error('JWT_ADMIN_SECRET is not set')
    return s
}

// Cookie is only sent to /api/admin/*, never to customer or rider routes.
const cookieOptions = { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'strict', path: '/api/admin' }

export function startAdminSession(res, admin) {
    const token = jwt.sign({ tv: admin.tokenVersion ?? 0 }, secret(), {
        subject: String(admin._id),
        audience: AUDIENCE,
        issuer: ISSUER,
        algorithm: 'HS256',
        expiresIn: Math.floor(TTL_MS / 1000),
    })
    res.cookie(COOKIE, token, { ...cookieOptions, maxAge: TTL_MS })
}

export const endAdminSession = (res) => res.clearCookie(COOKIE, cookieOptions)

export const publicAdmin = (a) => ({ id: String(a._id), name: a.name, email: a.email, role: 'admin' })

/** Guard for every protected admin route. Re-checks the account on each request. */
export const requireAdmin = async (req, res, next) => {
    try {
        const token = req.cookies?.[COOKIE]
        if (!token) throw new HttpError(401, 'Please sign in')

        let claims
        try {
            claims = jwt.verify(token, secret(), { audience: AUDIENCE, issuer: ISSUER, algorithms: ['HS256'] })
        } catch {
            endAdminSession(res)
            throw new HttpError(401, 'Session expired. Please sign in again')
        }

        const admin = await Admin.findById(claims.sub)
        if (!admin || admin.active === false || (admin.tokenVersion ?? 0) !== claims.tv) {
            endAdminSession(res)
            throw new HttpError(401, 'Session expired. Please sign in again')
        }

        req.admin = admin
        next()
    } catch (err) {
        next(err)
    }
}

/** CSRF defence for cookie sessions: state-changing requests must come from our own site. */
export const requireSameOrigin = (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
    const origin = req.get('origin')
    const allowed = [].concat(config.clientOrigins ?? [])
    if (origin && !allowed.includes(origin)) return next(new HttpError(403, 'Blocked request'))
    next()
}