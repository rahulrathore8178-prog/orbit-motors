import jwt from 'jsonwebtoken'
import { config, isProd } from '../../config/index.js'
import { User } from '../models/User.js'
import { HttpError, asyncHandler } from '../utils/http.js'

const COOKIE = 'om_token'
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

const cookieOptions = { httpOnly: true, sameSite: isProd ? 'none' : 'lax', secure: isProd, path: '/' }

export function startSession(res, user) {
  const token = jwt.sign({}, config.jwtSecret, { subject: String(user._id), algorithm: 'HS256', expiresIn: '7d' })
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: MAX_AGE_MS })
}

export const endSession = (res) => res.clearCookie(COOKIE, cookieOptions)

/** Sets req.user when a valid session cookie is present; never rejects. */
export const loadUser = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[COOKIE]
  if (token) {
    try {
      const { sub } = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] })
      req.user = await User.findById(sub)
    } catch {
      req.user = null
    }
  }
  next()
})

export const requireAuth = (req, _res, next) =>
  next(req.user ? undefined : new HttpError(401, 'Please sign in to continue'))

export const requireRole = (role) => (req, _res, next) =>
  next(!req.user ? new HttpError(401, 'Please sign in to continue') : req.user.role !== role ? new HttpError(403, 'Not allowed') : undefined)
