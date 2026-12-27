/**
 * app.js — the Express app factory (used by index.js and by the tests).
 *
 * createApp(options)
 *   - dbPath:        SQLite file to use (default: DB_PATH from env, resolved
 *                    against the server/ folder)
 *   - rateLimit:     enable the rate limiters (default true; tests disable
 *                    them except in the dedicated login-throttle test)
 *   - adminPassword: dev/test admin password override
 *
 * Static serving (dist/ + SPA fallback) lives in index.js, not here.
 */
import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { config } from './config.js'
import { openDb, resolveDbPath } from './db.js'
import { createPublicRouter } from './routes/public.js'
import { createAdminRouter } from './routes/admin.js'
import { apiError } from './errors.js'

export function createApp(options = {}) {
  const useRateLimit = options.rateLimit !== false
  const db = openDb(resolveDbPath(options.dbPath ?? config.dbPath))

  // JWT secret: from env, or an ephemeral random one in dev. (index.js
  // refuses to boot in production without a proper secret.)
  const secret =
    config.jwtSecret || (config.nodeEnv === 'production' ? '' : randomBytes(32).toString('hex'))
  // Admin password: prefer a bcrypt hash from env; otherwise hash the plain
  // ADMIN_PASSWORD (or the test override) at boot.
  const plainAdminPassword = options.adminPassword ?? config.adminPassword
  const adminHash =
    config.adminPasswordHash ||
    (plainAdminPassword ? bcrypt.hashSync(String(plainAdminPassword), 10) : null)

  const app = express()
  app.disable('x-powered-by')
  app.locals.db = db

  // Security headers. Strict CSP only in production; in dev the CSP is off so
  // the Vite dev server and HMR keep working.
  if (config.nodeEnv === 'production') {
    app.use(
      helmet({
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            'default-src': ["'self'"],
            'style-src': ["'self'", "'unsafe-inline'"],
            'img-src': ["'self'", 'data:', 'blob:', 'https:'],
            'connect-src': ["'self'"],
            'frame-ancestors': ["'none'"],
          },
        },
      })
    )
  } else {
    app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }))
  }

  // Promotion uploads have a larger parser ONLY after JWT authentication.
  const json = express.json({ limit: '128kb' })
  app.use((req, res, next) => {
    if (['POST', 'PUT'].includes(req.method) && /^\/api\/admin\/promotions(?:\/\d+)?\/?$/i.test(req.path)) return next()
    return json(req, res, next)
  })
  app.use(cookieParser())

  app.use('/api/public', createPublicRouter({ db, useRateLimit }))
  app.use(
    '/api/admin',
    createAdminRouter({ db, secret, adminHash, nodeEnv: config.nodeEnv, useRateLimit })
  )

  app.use('/api', (req, res) => apiError(res, 404, 'NOT_FOUND', 'API route not found'))

  // Final error handler (bad JSON bodies, unexpected errors…).
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err && err.type === 'entity.parse.failed') {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid JSON body')
    }
    if (err && err.type === 'entity.too.large') {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Request body too large')
    }
    console.error('Unhandled error:', err)
    return apiError(res, 500, 'INTERNAL', 'Something went wrong')
  })

  return app
}
