/**
 * routes/public.js — public JSON API (no auth).
 *
 *   GET  /api/public/config
 *   GET  /api/public/menu
 *   GET  /api/public/availability?date=YYYY-MM-DD&guests=N
 *   POST /api/public/reservations
 *   GET  /api/public/reservations/:ref?phone=1234
 *   POST /api/public/reservations/:ref/cancel { phone }
 *
 * Rate limits (when enabled): 120/min general on /api/public and 5/hour/IP on
 * POST /api/public/reservations. No CORS anywhere — same-origin only.
 */
import express from 'express'
import { mountPublicReviews } from './reviews.js'
import { mountPublicPromotions } from './promotions.js'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { apiError, zodDetails } from '../errors.js'
import { getSettings } from '../db.js'
import {
  availableSlots,
  insertReservation,
  existingReservationRequest,
  reservationFingerprint,
  slotProblem,
} from '../allocation.js'
import {
  availabilityQuerySchema,
  reservationCreateSchema,
} from '../schemas.js'
import { isValidDateStr, istNowMs, slotStartMs } from '../ist.js'

export function createPublicRouter({ db, useRateLimit }) {
  const router = express.Router()

  if (useRateLimit) {
    router.use(
      rateLimit({
        windowMs: 60 * 1000,
        limit: 120,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (req, res) =>
          apiError(res, 429, 'RATE_LIMITED', 'Too many requests. Please slow down.'),
      })
    )
  }

  mountPublicPromotions(router, db)
  mountPublicReviews(router, db, useRateLimit)

  router.get('/config', (req, res) => {
    const settings = getSettings(db)
    return res.json({
      hours: settings.hours,
      slotInterval: settings.slotInterval,
      diningDuration: settings.diningDuration,
      lastSeatingBuffer: settings.lastSeatingBuffer,
      maxPartySize: settings.maxPartySize,
      bookingWindowDays: settings.bookingWindowDays,
      bookingsOpen: settings.bookingsOpen,
      showPrices: settings.showPrices,
      contact: settings.contact,
      social: settings.social,
    })
  })

  router.get('/menu', (req, res) => {
    const settings = getSettings(db)
    const rows = db.prepare('SELECT * FROM menu_items ORDER BY category, sort, id').all()
    return res.json(
      rows.map((row) => ({
        id: row.id,
        category: row.category,
        name: { en: row.name_en, ta: row.name_ta },
        description: { en: row.description_en, ta: row.description_ta },
        era: row.era,
        veg: row.veg === 1,
        // price is exposed ONLY when prices are confirmed AND the item has one
        price: settings.showPrices && row.price !== null ? row.price : null,
        available: row.available === 1,
        featured: row.featured === 1,
        image: row.image,
        sample: row.sample === 1,
      }))
    )
  })

  router.get('/availability', (req, res) => {
    const settings = getSettings(db)
    const parsed = availabilityQuerySchema(settings.maxPartySize).safeParse({
      date: req.query.date,
      guests: req.query.guests,
    })
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid query parameters', zodDetails(parsed.error))
    }
    const date = parsed.data.date ?? ''
    const { guests } = parsed.data
    // Invalid, past or out-of-window dates → empty slot list, still 200.
    if (!isValidDateStr(date)) return res.json({ date, guests, slots: [] })
    return res.json({ date, guests, slots: availableSlots(db, { date, guests }) })
  })

  const reservationLimiter = useRateLimit
    ? rateLimit({
        windowMs: 60 * 60 * 1000,
        limit: 5,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (req, res) =>
          apiError(
            res,
            429,
            'RATE_LIMITED',
            'Too many reservations from this address. Please call the restaurant instead.'
          ),
      })
    : null
  if (reservationLimiter) router.post('/reservations', reservationLimiter)

  router.post('/reservations', (req, res) => {
    const body = req.body ?? {}

    // Honeypot: bots that fill the hidden field get a generic 400.
    if (body.honeypot !== undefined && body.honeypot !== null && String(body.honeypot).trim() !== '') {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Request could not be processed')
    }

    const settings = getSettings(db)
    const parsed = reservationCreateSchema(settings.maxPartySize).safeParse(body)
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid reservation details', zodDetails(parsed.error))
    }
    const { name, phone, guests, date, time, notes } = parsed.data
    const key=z.string().regex(/^[a-f0-9-]{32,36}$/i).optional().safeParse(body.requestId)
    if(!key.success) return apiError(res,400,'VALIDATION_ERROR','Invalid reservation request key.')
    const requestId=key.data
    const replyExisting=result=>result.conflict
      ? apiError(res,409,'REQUEST_CONFLICT','This retry key belongs to a different request.')
      : res.status(200).json({ref:result.ref,status:result.status,date:result.date,time:result.time,guests:result.guests})
    const existing=existingReservationRequest(db,requestId,reservationFingerprint(parsed.data))
    if(existing) return replyExisting(existing)

    if (!settings.bookingsOpen) {
      return apiError(res, 503, 'BOOKINGS_CLOSED', 'Online bookings are currently closed. Please call or WhatsApp us.')
    }

    const problem = slotProblem(settings, { date, time })
    if (problem) {
      return apiError(res, 409, 'CONFLICT', 'The selected time is not an available booking slot.', {
        reason: problem,
      })
    }

    const result = insertReservation(db, { name, phone, guests, date, time, notes, source: 'web', requestId })
    if (!result) {
      return apiError(res, 409, 'CONFLICT', 'The selected time is fully booked.', { reason: 'full' })
    }
    if(result.replayed || result.conflict) return replyExisting(result)
    return res.status(201).json({ ref: result.ref, status: 'pending', date, time, guests })
  })

  router.get('/reservations/:ref', (req, res) => {
    const row = db
      .prepare('SELECT ref, status, date, time, guests, phone FROM reservations WHERE ref = ?')
      .get(req.params.ref)
    if (!row) return apiError(res, 404, 'NOT_FOUND', 'Reservation not found')
    // the last 4 digits of the phone must match (full number also accepted)
    const supplied = String(req.query.phone ?? '').replace(/\D/g, '')
    if (supplied === '' || (supplied !== row.phone && supplied !== row.phone.slice(-4))) {
      return apiError(res, 404, 'NOT_FOUND', 'Reservation not found')
    }
    return res.json({
      ref: row.ref,
      status: row.status,
      date: row.date,
      time: row.time,
      guests: row.guests,
    })
  })

  router.post('/reservations/:ref/cancel', (req, res) => {
    const parsed = z
      .object({ phone: z.string().min(1, { message: 'phone is required' }).max(20) })
      .safeParse(req.body ?? {})
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid cancellation details', zodDetails(parsed.error))
    }
    const row = db.prepare('SELECT * FROM reservations WHERE ref = ?').get(req.params.ref)
    if (!row) return apiError(res, 404, 'NOT_FOUND', 'Reservation not found')
    const supplied = parsed.data.phone.replace(/\D/g, '')
    if (supplied !== row.phone && supplied !== row.phone.slice(-4)) {
      return apiError(res, 404, 'NOT_FOUND', 'Reservation not found')
    }
    if (row.status !== 'pending' && row.status !== 'confirmed') {
      return apiError(
        res,
        409,
        'CONFLICT',
        `A reservation with status "${row.status}" can no longer be cancelled online. Please call the restaurant.`
      )
    }
    if (slotStartMs(row.date, row.time) < istNowMs() + 120 * 60 * 1000) {
      return apiError(
        res,
        403,
        'FORBIDDEN',
        'Online cancellations need at least 2 hours notice before the reserved time. Please call the restaurant.'
      )
    }
    db.prepare("UPDATE reservations SET status = 'cancelled', updated_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      row.id
    )
    return res.json({ ref: row.ref, status: 'cancelled' })
  })

  return router
}
