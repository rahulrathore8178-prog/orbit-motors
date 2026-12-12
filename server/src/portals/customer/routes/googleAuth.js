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
 *   GET /api/auth/google/status    -> shows the exact callback URL this server uses (for Google Cloud setup)
 *
 * Existing customer  -> signed in, redirected to /home
 * New Google user    -> redirected to /register to add name, phone, car and address
 * Errors             -> redirected to /login?error=<code>
 *
 * WHO DECIDES THE CALLBACK URL: this server, and nothing else. The frontend never sends it.
 * The URL must be on the FRONTEND's address (Vite in development, Vercel in production), because that is where
 * the browser lives: the session cookie then belongs to the site the customer is on, and the redirects below
 * (/home, /register, /login) land on it. Both Vite and Vercel forward /api/* to this server.
 *
 *   1. GOOGLE_CALLBACK_URL, if set      (use it to force one exact URL)
 *   2. otherwise built from CLIENT_ORIGIN: the first non-localhost origin in production, the first localhost origin in development
 *
 * The URL is NEVER guessed from request headers: they differ between the sign-in request and Google's callback
 * (Vercel/Render rewrites, proxies), and Google rejects the sign-in if the two requests use different URLs.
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
const isLocalOrigin = (origin) => ['localhost', '127.0.0.1'].includes(new URL(origin).hostname)

// The API host Render gives this service (e.g. https://orbit-motors.onrender.com). Render sets it automatically.
const apiOrigin = (() => {
    try {
        return process.env.RENDER_EXTERNAL_URL ? new URL(process.env.RENDER_EXTERNAL_URL).origin : ''
    } catch {
        return ''
    }
})()

// On Render this is true even if NODE_ENV is not "production".
const deployed = isProd || Boolean(apiOrigin)

const fromClientOrigins = () => {
    const origin = config.clientOrigins.find((o) => {
        try {
            return deployed ? !isLocalOrigin(o) && o !== apiOrigin : isLocalOrigin(o)
        } catch {
            return false
        }
    })
    if (!origin) {
        throw new Error(
            deployed
                ? 'Set GOOGLE_CALLBACK_URL, or add your deployed frontend URL to CLIENT_ORIGIN'
                : 'Set GOOGLE_CALLBACK_URL, or add http://localhost:5173 to CLIENT_ORIGIN',
        )
    }
    return new URL('/api/auth/google/callback', origin).toString()
}

export const callbackUrl = () => {
    if (config.google.callbackUrl) {
        const url = new URL(config.google.callbackUrl)
        // Forgot the path (just the site address)? Add it, so a half-filled env var still works.
        if (url.pathname === '/') url.pathname = '/api/auth/google/callback'
        // Local Vite speaks plain http, so https://localhost can never work: fix it instead of failing in the browser.
        if (!deployed && url.protocol === 'https:' && isLocalOrigin(url.origin)) url.protocol = 'http:'
        // A callback on the API's own host can never work: sign-in starts on the frontend site (Vercel), so the
        // session cookie lives there, and the API host serves no pages. Use the frontend site instead.
        if (apiOrigin && url.origin === apiOrigin) {
            console.warn(`GOOGLE_CALLBACK_URL points at the API host (${apiOrigin}); using the frontend URL from CLIENT_ORIGIN instead.`)
            return fromClientOrigins()
        }
        return url.toString()
    }
    return fromClientOrigins()
}

/** A page of the website, as an absolute URL on the same site the sign-in used (the API host has no pages). */
const appUrl = (path) => {
    try {
        return new URL(path, new URL(callbackUrl()).origin).toString()
    } catch {
        return path
    }
}

const oauthClient = () => new google.auth.OAuth2(config.google.clientId, config.google.clientSecret, callbackUrl())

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

// Always sends the customer back to /login with a code the page turns into a readable message.
// `detail` (the raw reason) is only added outside production, so setup problems are obvious on screen.
const fail = (res, code, detail) => {
    res.clearCookie(STATE_COOKIE, stateCookieOptions)
    const extra = detail && !isProd ? `&detail=${encodeURIComponent(String(detail).slice(0, 200))}` : ''
    res.redirect(appUrl(`/login?error=${code}${extra}`))
}

router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
})

// Setup helper: open /api/auth/google/status and register the "callbackUrl" it shows in Google Cloud.
router.get('/status', (_req, res) => {
    try {
        res.json({ enabled: googleEnabled(), callbackUrl: callbackUrl() })
    } catch (err) {
        res.status(500).json({ enabled: googleEnabled(), error: err.message })
    }
})

router.get('/', (_req, res) => {
    if (!googleEnabled()) return fail(res, 'google_disabled')
    try {
        const state = randomBytes(24).toString('hex')
        const nonce = randomBytes(24).toString('hex')
        const proof = jwt.sign({ state, nonce, purpose: 'google-state' }, config.jwtSecret, { algorithm: 'HS256', expiresIn: '10m' })
        const client = oauthClient()
        const url = client.generateAuthUrl({ scope: ['openid', 'email', 'profile'], state, nonce, prompt: 'select_account' })

        res.cookie(STATE_COOKIE, proof, { ...stateCookieOptions, maxAge: TEN_MIN })
        if (!isProd) console.log(`[google] redirect_uri = ${callbackUrl()}`)
        res.redirect(url)
    } catch (err) {
        console.error('Google sign-in could not start:', err.message)
        fail(res, 'google_config', err.message)
    }
})

router.get('/callback', async (req, res) => {
    try {
        if (!googleEnabled()) return fail(res, 'google_disabled')
        if (req.query.error) return fail(res, 'google_denied') // the customer pressed Cancel

        let saved
        try {
            saved = jwt.verify(req.cookies?.[STATE_COOKIE], config.jwtSecret, { algorithms: ['HS256'] })
        } catch {
            return fail(res, 'google_session') // cookie missing or expired: blocked cookies, or the sign-in took too long
        }
        const { code, state } = req.query
        if (saved.purpose !== 'google-state' || typeof code !== 'string' || typeof state !== 'string' || !sameString(saved.state, state)) {
            return fail(res, 'google_failed')
        }
        res.clearCookie(STATE_COOKIE, stateCookieOptions) // a state works once

        const client = oauthClient()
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
            return res.redirect(appUrl('/home'))
        }

        // New customer: remember who they are, then collect their details on /register.
        const identity = jwt.sign(
            { purpose: 'google-identity', email, name: profile.name || '' },
            config.jwtSecret,
            { subject: profile.sub, algorithm: 'HS256', expiresIn: Math.floor(TWENTY_MIN / 1000) },
        )
        res.cookie(IDENTITY_COOKIE, identity, { ...identityCookieOptions, maxAge: TWENTY_MIN })
        res.redirect(appUrl('/register'))
    } catch (err) {
        console.error('Google sign-in failed:', err.message)
        const msg = String(err?.message ?? '')
        const code = /redirect_uri_mismatch|invalid_client|unauthorized_client/i.test(msg)
            ? 'google_config'
            : /invalid_grant/i.test(msg)
                ? 'google_session'
                : 'google_failed'
        fail(res, code, msg)
    }
})

export default router