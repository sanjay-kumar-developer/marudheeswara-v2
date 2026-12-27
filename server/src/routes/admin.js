/**
 * routes/admin.js — admin API. Every route except /login sits behind the JWT
 * cookie middleware (requireAdmin). The login rate limiter applies ONLY to
 * POST /api/admin/login.
 *
 *   POST   /api/admin/login           { password }
 *   POST   /api/admin/logout
 *   GET    /api/admin/me
 *   GET    /api/admin/summary
 *   GET    /api/admin/reservations?from&to&status&q&page&limit
 *   GET    /api/admin/reservations/:id
 *   POST   /api/admin/reservations     (source "manual", may override booking window)
 *   PATCH  /api/admin/reservations/:id ({ status } and/or field edits)
 *   GET    /api/admin/export.csv?from&to&status&q
 *   GET|POST     /api/admin/tables ; PATCH|DELETE /api/admin/tables/:id
 *   GET|POST     /api/admin/menu   ; PATCH|DELETE /api/admin/menu/:id
 *   GET|PUT      /api/admin/settings
 */
import express from 'express'
import { mountAdminReviews } from './reviews.js'
import { mountAdminPromotions } from './promotions.js'
import { apiError, zodDetails } from '../errors.js'
import { getSettings, withImmediateTransaction } from '../db.js'
import {
  allocateTables,
  insertReservation,
  manualTablesProblem,
  parseTableIds,
  timeFitsWindow,
} from '../allocation.js'
import { addDays, istTodayStr } from '../ist.js'
import { buildReservationsCsv } from '../csv.js'
import {
  createLoginLimiter,
  handleLogin,
  handleLogout,
  handleMe,
  requireAdmin,
} from '../auth.js'
import {
  listQuerySchema,
  menuCreateSchema,
  menuPatchSchema,
  reservationCreateSchema,
  reservationPatchSchema,
  settingsSchema,
  tableCreateSchema,
  tablePatchSchema,
} from '../schemas.js'

function rowToApi(row) {
  return {
    id: row.id,
    ref: row.ref,
    name: row.name,
    phone: row.phone,
    guests: row.guests,
    date: row.date,
    time: row.time,
    status: row.status,
    tableIds: parseTableIds(row.table_ids),
    source: row.source,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function menuRowToApi(row) {
  return {
    id: row.id,
    category: row.category,
    name: { en: row.name_en, ta: row.name_ta },
    description: { en: row.description_en, ta: row.description_ta },
    era: row.era,
    veg: row.veg === 1,
    price: row.price, // admin always sees the raw price
    available: row.available === 1,
    featured: row.featured === 1,
    image: row.image,
    sort: row.sort,
    sample: row.sample === 1,
  }
}

function tableRowToApi(row) {
  return { id: row.id, label: row.label, capacity: row.capacity, active: row.active === 1 }
}

/** WHERE builder shared by the list and the CSV export (same filters). */
function buildFilters(query) {
  const where = []
  const params = []
  if (query.from) {
    where.push('date >= ?')
    params.push(query.from)
  }
  if (query.to) {
    where.push('date <= ?')
    params.push(query.to)
  }
  if (query.status) {
    where.push('status = ?')
    params.push(query.status)
  }
  if (query.q) {
    const escaped = query.q.replace(/[\\%_]/g, (m) => `\\${m}`)
    where.push(`(name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR ref LIKE ? ESCAPE '\\')`)
    params.push(`%${escaped}%`, `%${escaped}%`, `%${escaped}%`)
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''
  return { whereSql, params }
}

function parseIdParam(value) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

export function createAdminRouter({ db, secret, adminHash, nodeEnv, useRateLimit }) {
  const router = express.Router()

  // --- session -------------------------------------------------------------
  if (useRateLimit) router.post('/login', createLoginLimiter())
  router.post('/login', handleLogin({ adminHash, secret, nodeEnv }))

  // everything below requires a valid admin cookie
  router.use(requireAdmin(secret))
  router.post('/logout', handleLogout({ nodeEnv }))
  router.get('/me', handleMe)
  mountAdminPromotions(router, db)
  mountAdminReviews(router, db)

  // --- summary -------------------------------------------------------------
  router.get('/summary', (req, res) => {
    const today = istTodayStr()
    const active = "status IN ('pending','confirmed','seated','completed')"
    const todayRow = db
      .prepare(`SELECT COUNT(*) AS c, COALESCE(SUM(guests), 0) AS g FROM reservations WHERE date = ? AND ${active}`)
      .get(today)
    const pending = db.prepare("SELECT COUNT(*) AS c FROM reservations WHERE status = 'pending'").get().c
    const weekRows = db
      .prepare(
        `SELECT date, COUNT(*) AS c, COALESCE(SUM(guests), 0) AS g
         FROM reservations WHERE date BETWEEN ? AND ? AND ${active} GROUP BY date`
      )
      .all(today, addDays(today, 6))
    const byDate = new Map(weekRows.map((r) => [r.date, r]))
    const week = []
    for (let i = 0; i < 7; i++) {
      const date = addDays(today, i)
      const row = byDate.get(date)
      week.push({ date, reservations: row ? row.c : 0, covers: row ? row.g : 0 })
    }
    return res.json({
      today: { date: today, reservations: todayRow.c, covers: todayRow.g },
      pending,
      week,
    })
  })

  // --- reservations: list ---------------------------------------------------
  router.get('/reservations', (req, res) => {
    const parsed = listQuerySchema.safeParse(req.query ?? {})
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid query parameters', zodDetails(parsed.error))
    }
    const { whereSql, params } = buildFilters(parsed.data)
    const total = db
      .prepare(`SELECT COUNT(*) AS c FROM reservations ${whereSql}`)
      .get(...params).c
    const { page, limit } = parsed.data
    const rows = db
      .prepare(`SELECT * FROM reservations ${whereSql} ORDER BY date, time, id LIMIT ? OFFSET ?`)
      .all(...params, limit, (page - 1) * limit)
    return res.json({
      rows: rows.map(rowToApi),
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    })
  })

  router.get('/reservations/:id', (req, res) => {
    const id = parseIdParam(req.params.id)
    const row = id ? db.prepare('SELECT * FROM reservations WHERE id = ?').get(id) : undefined
    if (!row) return apiError(res, 404, 'NOT_FOUND', 'Reservation not found')
    return res.json(rowToApi(row))
  })

  // --- reservations: manual create ------------------------------------------
  router.post('/reservations', (req, res) => {
    const settings = getSettings(db)
    const parsed = reservationCreateSchema(settings.maxPartySize).safeParse(req.body ?? {})
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid reservation details', zodDetails(parsed.error))
    }
    const { name, phone, guests, date, time, notes } = parsed.data
    // Admin may override the booking window (past / beyond-window dates and
    // unaligned times are fine) but the time must still sit inside a service
    // window with the whole meal fitting.
    if (!timeFitsWindow(settings, { date, time })) {
      return apiError(res, 409, 'CONFLICT', 'The time is not inside a service window for that date.')
    }
    const result = insertReservation(db, { name, phone, guests, date, time, notes, source: 'manual' })
    if (!result) {
      return apiError(res, 409, 'CONFLICT', 'No table combination is free at that time.', { reason: 'full' })
    }
    const row = db.prepare('SELECT * FROM reservations WHERE id = ?').get(result.id)
    return res.status(201).json(rowToApi(row))
  })

  // --- reservations: update -------------------------------------------------
  router.patch('/reservations/:id', (req, res) => {
    const id = parseIdParam(req.params.id)
    const row = id ? db.prepare('SELECT * FROM reservations WHERE id = ?').get(id) : undefined
    if (!row) return apiError(res, 404, 'NOT_FOUND', 'Reservation not found')

    const settings = getSettings(db)
    const parsed = reservationPatchSchema(settings.maxPartySize).safeParse(req.body ?? {})
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid update', zodDetails(parsed.error))
    }
    const patch = parsed.data
    if (Object.keys(patch).length === 0) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'No updatable fields provided')
    }

    const next = {
      name: row.name,
      phone: row.phone,
      guests: row.guests,
      date: row.date,
      time: row.time,
      notes: row.notes,
      status: row.status,
      tableIds: parseTableIds(row.table_ids),
    }
    for (const key of Object.keys(patch)) next[key] = patch[key]
    const touchesTiming = ['date', 'time', 'guests', 'tableIds'].some((k) => k in patch)
    const manualTables = 'tableIds' in patch

    const result = withImmediateTransaction(db, (p) => {
      if (p.touchesTiming) {
        if (!timeFitsWindow(p.settings, { date: p.next.date, time: p.next.time })) {
          return { status: 409, code: 'CONFLICT', message: 'The time is not inside a service window for that date.' }
        }
        if (p.manualTables) {
          const problem = manualTablesProblem(db, {
            date: p.next.date,
            time: p.next.time,
            guests: p.next.guests,
            tableIds: p.next.tableIds,
            excludeId: p.id,
            settings: p.settings,
          })
          if (problem) return { status: 409, code: 'CONFLICT', message: problem }
        } else {
          const allocated = allocateTables(db, {
            date: p.next.date,
            time: p.next.time,
            guests: p.next.guests,
            excludeId: p.id,
          })
          if (!allocated) {
            return { status: 409, code: 'CONFLICT', message: 'No table combination is free at that time.' }
          }
          p.next.tableIds = allocated
        }
      }
      const sets = ['updated_at = @updated_at']
      const params = { id: p.id, updated_at: new Date().toISOString() }
      for (const field of ['name', 'phone', 'guests', 'date', 'time', 'notes', 'status']) {
        if (field in p.patch) {
          sets.push(`${field} = @${field}`)
          params[field] = p.next[field]
        }
      }
      if (p.touchesTiming) {
        sets.push('table_ids = @table_ids')
        params.table_ids = JSON.stringify(p.next.tableIds)
      }
      db.prepare(`UPDATE reservations SET ${sets.join(', ')} WHERE id = @id`).run(params)
      return { row: db.prepare('SELECT * FROM reservations WHERE id = ?').get(p.id) }
    }, { id, next, patch, touchesTiming, manualTables, settings })
    if (result.status) return apiError(res, result.status, result.code, result.message)
    return res.json(rowToApi(result.row))
  })

  // --- CSV export -----------------------------------------------------------
  router.get('/export.csv', (req, res) => {
    const parsed = listQuerySchema.safeParse(req.query ?? {})
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid query parameters', zodDetails(parsed.error))
    }
    const { whereSql, params } = buildFilters(parsed.data)
    const rows = db.prepare(`SELECT * FROM reservations ${whereSql} ORDER BY date, time, id`).all(...params)
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="reservations.csv"')
    return res.status(200).send(buildReservationsCsv(rows))
  })

  // --- tables ---------------------------------------------------------------
  router.get('/tables', (req, res) => {
    const rows = db.prepare('SELECT id, label, capacity, active FROM dining_tables ORDER BY id').all()
    return res.json(rows.map(tableRowToApi))
  })

  router.post('/tables', (req, res) => {
    const parsed = tableCreateSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid table details', zodDetails(parsed.error))
    }
    const { label, capacity, active } = parsed.data
    const info = db
      .prepare('INSERT INTO dining_tables (label, capacity, active) VALUES (?, ?, ?)')
      .run(label, capacity, active ? 1 : 0)
    const row = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(info.lastInsertRowid)
    return res.status(201).json(tableRowToApi(row))
  })

  router.patch('/tables/:id', (req, res) => {
    const id = parseIdParam(req.params.id)
    const existing = id ? db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(id) : undefined
    if (!existing) return apiError(res, 404, 'NOT_FOUND', 'Table not found')
    const parsed = tablePatchSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid table details', zodDetails(parsed.error))
    }
    const patch = parsed.data
    if (Object.keys(patch).length === 0) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'No updatable fields provided')
    }
    const sets = []
    const params = { id }
    if ('label' in patch) {
      sets.push('label = @label')
      params.label = patch.label
    }
    if ('capacity' in patch) {
      sets.push('capacity = @capacity')
      params.capacity = patch.capacity
    }
    if ('active' in patch) {
      sets.push('active = @active')
      params.active = patch.active ? 1 : 0
    }
    db.prepare(`UPDATE dining_tables SET ${sets.join(', ')} WHERE id = @id`).run(params)
    const row = db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(id)
    return res.json(tableRowToApi(row))
  })

  router.delete('/tables/:id', (req, res) => {
    const id = parseIdParam(req.params.id)
    const existing = id ? db.prepare('SELECT * FROM dining_tables WHERE id = ?').get(id) : undefined
    if (!existing) return apiError(res, 404, 'NOT_FOUND', 'Table not found')
    const today = istTodayStr()
    const upcoming = db
      .prepare(`SELECT table_ids FROM reservations WHERE date >= ? AND status IN ('pending','confirmed','seated')`)
      .all(today)
    const blocked = upcoming.some((r) => parseTableIds(r.table_ids).includes(id))
    if (blocked) {
      return apiError(
        res,
        409,
        'CONFLICT',
        'This table has upcoming reservations and cannot be deleted. Deactivate it instead.'
      )
    }
    db.prepare('DELETE FROM dining_tables WHERE id = ?').run(id)
    return res.json({ ok: true })
  })

  // --- menu -----------------------------------------------------------------
  router.get('/menu', (req, res) => {
    const rows = db.prepare('SELECT * FROM menu_items ORDER BY category, sort, id').all()
    return res.json(rows.map(menuRowToApi))
  })

  router.post('/menu', (req, res) => {
    const parsed = menuCreateSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid menu item', zodDetails(parsed.error))
    }
    const item = parsed.data
    const info = db
      .prepare(
        `INSERT INTO menu_items
         (category, name_en, name_ta, description_en, description_ta, era, veg, price, available, featured, image, sort, sample)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        item.category,
        item.name_en,
        item.name_ta,
        item.description_en,
        item.description_ta,
        item.era,
        item.veg ? 1 : 0,
        item.price,
        item.available ? 1 : 0,
        item.featured ? 1 : 0,
        item.image,
        item.sort,
        item.sample ? 1 : 0
      )
    const row = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(info.lastInsertRowid)
    return res.status(201).json(menuRowToApi(row))
  })

  router.patch('/menu/:id', (req, res) => {
    const id = parseIdParam(req.params.id)
    const existing = id ? db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id) : undefined
    if (!existing) return apiError(res, 404, 'NOT_FOUND', 'Menu item not found')
    const parsed = menuPatchSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid menu item update', zodDetails(parsed.error))
    }
    const patch = parsed.data
    if (Object.keys(patch).length === 0) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'No updatable fields provided')
    }
    const sets = []
    const params = { id }
    for (const field of ['category', 'name_en', 'name_ta', 'description_en', 'description_ta', 'era', 'image']) {
      if (field in patch) {
        sets.push(`${field} = @${field}`)
        params[field] = patch[field]
      }
    }
    if ('price' in patch) {
      sets.push('price = @price')
      params.price = patch.price // may be null → cleared
    }
    for (const field of ['veg', 'available', 'featured', 'sample']) {
      if (field in patch) {
        sets.push(`${field} = @${field}`)
        params[field] = patch[field] ? 1 : 0
      }
    }
    if ('sort' in patch) {
      sets.push('sort = @sort')
      params.sort = patch.sort
    }
    db.prepare(`UPDATE menu_items SET ${sets.join(', ')} WHERE id = @id`).run(params)
    const row = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id)
    return res.json(menuRowToApi(row))
  })

  router.delete('/menu/:id', (req, res) => {
    const id = parseIdParam(req.params.id)
    const existing = id ? db.prepare('SELECT id FROM menu_items WHERE id = ?').get(id) : undefined
    if (!existing) return apiError(res, 404, 'NOT_FOUND', 'Menu item not found')
    db.prepare('DELETE FROM menu_items WHERE id = ?').run(id)
    return res.json({ ok: true })
  })

  // --- settings ---------------------------------------------------------------
  router.get('/settings', (req, res) => {
    return res.json(getSettings(db))
  })

  router.put('/settings', (req, res) => {
    const parsed = settingsSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'Invalid settings', zodDetails(parsed.error))
    }
    const entries = Object.entries(parsed.data.settings)
    if (entries.length === 0) {
      return apiError(res, 400, 'VALIDATION_ERROR', 'No valid settings keys provided')
    }
    const upsert = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    withImmediateTransaction(db, (list) => {
      for (const [key, value] of list) upsert.run(key, JSON.stringify(value))
    }, entries)
    return res.json(getSettings(db))
  })

  return router
}
