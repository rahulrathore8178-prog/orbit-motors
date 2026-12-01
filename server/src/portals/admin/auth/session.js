import jwt from 'jsonwebtoken'
import { HttpError } from '../utils/httpError.js'
import { User } from '../models/User.js'
import { Partner } from '../models/Partner.js'
import { Admin } from '../models/Admin.js'

const isProd = process.env.NODE_ENV === 'production'

// One entry per portal: own cookie, own secret, own lifetime, own path.
const PORTALS = {
    customer: { cookie: 'om_customer', secret: process.env.JWT_CUSTOMER_SECRET, ttlMs: 7 * 24 * 36e5, sameSite: 'lax', path: '/api' },
    partner: { cookie: 'om_partner', secret: process.env.JWT_PARTNER_SECRET, ttlMs: 7 * 24 * 36e5, sameSite: 'lax', path: '/api' },
    admin: { cookie: 'om_admin', secret: process.env.JWT_ADMIN_SECRET, ttlMs: 2 * 36e5, sameSite: 'strict', path: '/api/admin' },
}

const MODELS = { customer: User, partner: Partner, admin: Admin }

// "Is this account still allowed in?" is checked on every request, not just at login.
const isUsable = {
    customer: (u) => !u.disabled,
    partner: (u) => u.status === 'approved',
    admin: (u) => u.active !== false,
}

const cookieOpts = (cfg) => ({ httpOnly: true, secure: isProd, sameSite: cfg.sameSite, path: cfg.path })

export function startSession(res, portal, principal) {
    const cfg = PORTALS[portal]
    const token = jwt.sign({ tv: principal.tokenVersion ?? 0 }, cfg.secret, {
        subject: String(principal._id),
        audience: portal,
        issuer: 'orbit-motors',
        expiresIn: Math.floor(cfg.ttlMs / 1000),
    })
    res.cookie(cfg.cookie, token, { ...cookieOpts(cfg), maxAge: cfg.ttlMs })
}

export function clearSession(res, portal) {
    res.clearCookie(PORTALS[portal].cookie, cookieOpts(PORTALS[portal]))
}

// Put this in front of every protected route: app.use('/api/admin', requirePortal('admin'), ...)
export const requirePortal = (portal) => async (req, _res, next) => {
    try {
        const cfg = PORTALS[portal]
        const token = req.cookies?.[cfg.cookie]
        if (!token) throw new HttpError(401, 'Please sign in')

        let claims
        try {
            claims = jwt.verify(token, cfg.secret, { audience: portal, issuer: 'orbit-motors' })
        } catch {
            throw new HttpError(401, 'Session expired')
        }

        const principal = await MODELS[portal].findById(claims.sub)
        if (!principal || (principal.tokenVersion ?? 0) !== claims.tv || !isUsable[portal](principal)) {
            throw new HttpError(401, 'Session expired')
        }

        req.auth = { portal, id: principal._id, principal }
        next()
    } catch (err) {
        next(err)
    }
}

// Extra CSRF defence for cookie sessions: state-changing requests must come from our site.
export const requireSameOrigin = (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
    const origin = req.get('origin')
    if (origin && origin !== process.env.WEB_ORIGIN) return next(new HttpError(403, 'Blocked request'))
    next()
}