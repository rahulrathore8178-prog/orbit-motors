import { Router } from 'express'
import { google } from 'googleapis'
import jwt from 'jsonwebtoken'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { config, isProd } from '../../../config/index.js'
import { User } from '../../../shared/models/User.js'
import { startSession } from '../../../shared/middleware/auth.js'

/*
 * Sign in with Google (authorization-code flow, handled entirely on the server).
 *
 *   GET /api/auth/google           -> sends the browser to Google
 *   GET /api/auth/google/callback  -> Google sends it back here with ?code=
 *
 * Existing customer  -> signed in, redirected to /home
 * New Google user    -> redirected to /register to add name, phone, car and address
 * Errors             -> redirected to /login?error=<code>
 *
 * All redirects are relative, so they land on whichever site the browser used (Vite in development, Vercel in production).
 */

const router = Router()

const STATE_COOKIE = 'om_gstate' // proves the callback belongs to a sign-in this browser started
const IDENTITY_COOKIE = 'om_gid' // a verified Google identity waiting to finish registration
const TEN_MIN = 10 * 60 * 1000
const TWENTY_MIN = 20 * 60 * 1000

const cookieBase = { httpOnly: true, sameSite: isProd ? 'none' : 'lax', secure: isProd }
export const stateCookieOptions = { ...cookieBase, path: '/api/auth/google' }
export const identityCookieOptions = { ...cookieBase, path: '/api/auth' }
export { IDENTITY_COOKIE }

const googleEnabled = () => Boolean(config.google.clientId && config.google.clientSecret)
const callbackUrl = (req) => {
    if (config.google.callbackUrl) return config.google.callbackUrl

    const forwardedHost = req.get('x-forwarded-host')?.split(',')[0].trim()
    const forwardedProtocol = req.get('x-forwarded-proto')?.split(',')[0].trim()
    const requestOrigin = (host, protocol) => {
        if (!host || !['http', 'https'].includes(protocol)) return null
        try {
            return new URL(`${protocol}://${host}`).origin
        } catch {
            return null
        }
    }
    const allowedOrigins = config.clientOrigins.flatMap((clientOrigin) => {
        try {
            return [new URL(clientOrigin).origin]
        } catch {
            return []
        }
    })
    const allowedOrigin = (origin) => allowedOrigins.find((allowed) => allowed === origin)
    const refererOrigin = (() => {
        try {
            return req.get('referer') ? new URL(req.get('referer')).origin : null
        } catch {
            return null
        }
    })()
    const publicOrigin =
        allowedOrigin(req.get('origin')) ||
        allowedOrigin(refererOrigin) ||
        allowedOrigin(requestOrigin(forwardedHost, forwardedProtocol)) ||
        allowedOrigin(requestOrigin(req.get('host'), req.protocol))

    let origin = publicOrigin
    if (!origin) {
        const apiHost = (() => {
            try {
                return new URL(requestOrigin(req.get('host'), req.protocol)).hostname
            } catch {
                return null
            }
        })()
        const sameHostOrigins = allowedOrigins.filter((allowed) => new URL(allowed).hostname === apiHost)
        if (sameHostOrigins.length === 1) origin = sameHostOrigins[0]
    }

    if (!origin) {
        const fallbackOrigins = allowedOrigins.filter((allowed) => {
            const hostname = new URL(allowed).hostname
            const isLocal = hostname === 'localhost' || hostname === '127.0.0.1'
            return isProd ? !isLocal : isLocal
        })
        if (fallbackOrigins.length === 1) origin = fallbackOrigins[0]
    }

    if (!origin) throw new Error('Unable to determine a unique frontend origin from CLIENT_ORIGIN')

    return new URL('/api/auth/google/callback', origin).toString()
}
const oauthClient = (req) =>
    new google.auth.OAuth2(config.google.clientId, config.google.clientSecret, callbackUrl(req))

const sameString = (a, b) => {
    const x = Buffer.from(String(a))
    const y = Buffer.from(String(b))
    return x.length === y.length && timingSafeEqual(x, y)
}

/** The verified Google identity from a recent sign-in, or null. */
export const readGoogleIdentity = (req) => {
    try {
        const p = jwt.verify(req.cookies?.[IDENTITY_COOKIE], config.jwtSecret, { algorithms: ['HS256'] })
        return p.purpose === 'google-identity' ? { sub: p.sub, email: p.email, name: p.name } : null
    } catch {
        return null
    }
}

const fail = (res, code) => {
    res.clearCookie(STATE_COOKIE, stateCookieOptions)
    res.redirect(`/login?error=${code}`)
}

router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
})

router.get('/', (req, res) => {
    if (!googleEnabled()) return res.redirect('/login?error=google_disabled')

    const state = randomBytes(24).toString('hex')
    const nonce = randomBytes(24).toString('hex')
    const proof = jwt.sign({ state, nonce, purpose: 'google-state' }, config.jwtSecret, { algorithm: 'HS256', expiresIn: '10m' })
    res.cookie(STATE_COOKIE, proof, { ...stateCookieOptions, maxAge: TEN_MIN })

    res.redirect(
        oauthClient(req).generateAuthUrl({
            scope: ['openid', 'email', 'profile'],
            state,
            nonce,
            prompt: 'select_account',
        }),
    )
})

router.get('/callback', async (req, res) => {
    try {
        if (!googleEnabled()) return fail(res, 'google_disabled')
        if (req.query.error) return fail(res, 'google_denied') // the customer pressed Cancel

        let saved
        try {
            saved = jwt.verify(req.cookies?.[STATE_COOKIE], config.jwtSecret, { algorithms: ['HS256'] })
        } catch {
            return fail(res, 'google_failed')
        }
        const { code, state } = req.query
        if (saved.purpose !== 'google-state' || typeof code !== 'string' || typeof state !== 'string' || !sameString(saved.state, state)) {
            return fail(res, 'google_failed')
        }
        res.clearCookie(STATE_COOKIE, stateCookieOptions) // a state works once

        const client = oauthClient(req)
        const { tokens } = await client.getToken(code)
        const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: config.google.clientId })
        const profile = ticket.getPayload()
        if (!profile?.sub || !profile.email || profile.email_verified !== true || !sameString(profile.nonce ?? '', saved.nonce)) {
            return fail(res, 'google_unverified')
        }
        const email = profile.email.toLowerCase()

        let user = await User.findOne({ googleId: profile.sub })
        if (!user) {
            // First Google sign-in for an account that already has this (Google-verified) email: link it.
            const byEmail = await User.findOne({ email })
            if (byEmail) {
                if (byEmail.role !== 'customer') return fail(res, 'staff_account')
                byEmail.googleId = profile.sub
                await byEmail.save()
                user = byEmail
            }
        }

        if (user) {
            if (user.role !== 'customer') return fail(res, 'staff_account')
            res.clearCookie(IDENTITY_COOKIE, identityCookieOptions)
            startSession(res, user)
            return res.redirect('/home')
        }

        // New customer: remember who they are, then collect their details on /register.
        const identity = jwt.sign(
            { purpose: 'google-identity', email, name: profile.name || '' },
            config.jwtSecret,
            { subject: profile.sub, algorithm: 'HS256', expiresIn: Math.floor(TWENTY_MIN / 1000) },
        )
        res.cookie(IDENTITY_COOKIE, identity, { ...identityCookieOptions, maxAge: TWENTY_MIN })
        res.redirect('/register')
    } catch (err) {
        console.error('Google sign-in failed:', err.message)
        fail(res, 'google_failed')
    }
})

export default router