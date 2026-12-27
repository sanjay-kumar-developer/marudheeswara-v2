/**
 * auth.js — admin session: login / logout / me + the JWT cookie middleware.
 *
 * The JWT (HS256, payload { sub: "admin" }, 8h TTL) travels in an httpOnly
 * cookie named "mrw_admin": SameSite=Strict, Secure in production,
 * Path=/api/admin. bcryptjs compares the submitted password against
 * ADMIN_PASSWORD_HASH (preferred) or ADMIN_PASSWORD hashed at boot.
 */
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { apiError } from './errors.js'

export const COOKIE_NAME = 'mrw_admin'
const TOKEN_TTL_HOURS = 8
const TOKEN_TTL_MS = TOKEN_TTL_HOURS * 60 * 60 * 1000

const loginSchema = z.object({ password: z.string().min(1).max(200) })

/** 5 attempts / 15 min / IP — mounted on the login route only. */
export function createLoginLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) =>
      apiError(res, 429, 'RATE_LIMITED', 'Too many login attempts. Please try again later.'),
  })
}

function cookieOptions(nodeEnv) {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: nodeEnv === 'production',
    path: '/api/admin',
    maxAge: TOKEN_TTL_MS,
  }
}

/** POST /api/admin/login { password } → sets the httpOnly JWT cookie. */
export function handleLogin({ adminHash, secret, nodeEnv }) {
  return (req, res) => {
    const parsed = loginSchema.safeParse(req.body ?? {})
    if (!parsed.success) return apiError(res, 401, 'UNAUTHORIZED', 'Invalid credentials')
    if (!adminHash || !secret) return apiError(res, 401, 'UNAUTHORIZED', 'Invalid credentials')
    let ok = false
    try {
      ok = bcrypt.compareSync(parsed.data.password, adminHash)
    } catch {
      ok = false
    }
    if (!ok) return apiError(res, 401, 'UNAUTHORIZED', 'Invalid credentials')
    const token = jwt.sign({ sub: 'admin' }, secret, {
      algorithm: 'HS256',
      expiresIn: `${TOKEN_TTL_HOURS}h`,
    })
    res.cookie(COOKIE_NAME, token, cookieOptions(nodeEnv))
    return res.json({ ok: true })
  }
}

/** POST /api/admin/logout — clears the cookie. */
export function handleLogout({ nodeEnv }) {
  return (req, res) => {
    res.clearCookie(COOKIE_NAME, cookieOptions(nodeEnv))
    return res.json({ ok: true })
  }
}

/** GET /api/admin/me — { ok: true } (the middleware already authenticated). */
export function handleMe(req, res) {
  return res.json({ ok: true })
}

/** JWT cookie check for EVERY /api/admin route except login. */
export function requireAdmin(secret) {
  return (req, res, next) => {
    const token = req.cookies ? req.cookies[COOKIE_NAME] : undefined
    if (!token) return apiError(res, 401, 'UNAUTHORIZED', 'Authentication required')
    try {
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
      if (payload?.sub !== 'admin') {
        return apiError(res, 401, 'UNAUTHORIZED', 'Authentication required')
      }
      return next()
    } catch {
      return apiError(res, 401, 'UNAUTHORIZED', 'Authentication required')
    }
  }
}
