/**
 * allocation.js — slot maths, occupancy and table allocation (the core logic).
 *
 * Pure functions + explicit db access. Times are "HH:mm" and minutes-from-
 * midnight; every "now / today" decision uses the IST wall clock from ist.js.
 *
 * Rules:
 *  - A reservation occupies its table(s) for `diningDuration` minutes from
 *    its start. Occupying statuses = pending | confirmed | seated
 *    (cancelled / no_show / completed release the tables).
 *  - Auto-allocation: best-fit single table (smallest active capacity ≥
 *    guests); else a combination of up to 3 active tables — fewest tables
 *    first, then the smallest total capacity, deterministic by id. If none
 *    fits, the slot is Full.
 *  - Allocate + INSERT always run inside withImmediateTransaction()
 *    (BEGIN IMMEDIATE) so two simultaneous requests can never double-book.
 */
import { randomInt, createHash } from 'node:crypto'
import { getSettings, withImmediateTransaction } from './db.js'
import {
  isValidDateStr,
  isValidTimeStr,
  istNowMs,
  istTodayStr,
  daysBetween,
  weekdayOf,
  minutesOf,
  minutesToHHMM,
  slotStartMs,
} from './ist.js'

export const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O/1/I
export const OCCUPYING_STATUSES = ['pending', 'confirmed', 'seated']

/** "MRD-" + 6 chars from a collision-safe alphabet. */
export function makeRef() {
  let ref = ''
  for (let i = 0; i < 6; i++) ref += REF_ALPHABET[randomInt(REF_ALPHABET.length)]
  return `MRD-${ref}`
}

/** table_ids JSON → array of integers (defensive against bad data). */
export function parseTableIds(json) {
  try {
    const parsed = JSON.parse(json ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id) => Number.isInteger(id)) : []
  } catch {
    return []
  }
}

/** Service windows of a date (minutes from midnight); [] when closed/invalid. */
export function dayWindows(settings, date) {
  if (!isValidDateStr(date)) return []
  const day = settings?.hours?.[String(weekdayOf(date))]
  if (!day || day.closed || !Array.isArray(day.windows)) return []
  const out = []
  for (const w of day.windows) {
    if (!isValidTimeStr(w?.open) || !isValidTimeStr(w?.close)) continue
    out.push({ open: minutesOf(w.open), close: minutesOf(w.close) })
  }
  return out
}

/** All candidate start times for a date, aligned to slotInterval from each window open. */
export function candidateSlots(settings, date) {
  const step =
    Number.isInteger(settings?.slotInterval) && settings.slotInterval > 0 ? settings.slotInterval : 30
  const seen = new Set()
  const out = []
  for (const w of dayWindows(settings, date)) {
    const lastStart = w.close - settings.diningDuration - settings.lastSeatingBuffer
    for (let t = w.open; t <= lastStart; t += step) {
      if (seen.has(t)) continue
      seen.add(t)
      out.push({ time: minutesToHHMM(t) })
    }
  }
  return out
}

/** True when date is within today..today+bookingWindowDays-1 (IST). */
export function withinBookingWindow(settings, date) {
  if (!isValidDateStr(date)) return false
  const diff = daysBetween(istTodayStr(), date)
  return diff >= 0 && diff < settings.bookingWindowDays
}

/**
 * Why a PUBLIC slot request is invalid (null = valid). Covers: malformed
 * values, the booking window, closed days, windows, last-seating buffer,
 * grid alignment and past times.
 */
export function slotProblem(settings, { date, time }) {
  if (!isValidDateStr(date) || !isValidTimeStr(time)) return 'invalid'
  if (!withinBookingWindow(settings, date)) return 'outside_booking_window'
  const startMin = minutesOf(time)
  const fitsAlignedWindow = dayWindows(settings, date).some((w) => {
    const lastStart = w.close - settings.diningDuration - settings.lastSeatingBuffer
    if (startMin < w.open || startMin > lastStart) return false
    return (startMin - w.open) % settings.slotInterval === 0
  })
  if (!fitsAlignedWindow) return 'not_a_valid_slot'
  if (slotStartMs(date, time) <= istNowMs()) return 'in_the_past'
  return null
}

/**
 * ADMIN/manual rule: any time inside a service window whose whole meal fits
 * (start ≥ open and start + diningDuration ≤ close). The booking window and
 * the slot grid do NOT apply to manual bookings.
 */
export function timeFitsWindow(settings, { date, time }) {
  if (!isValidDateStr(date) || !isValidTimeStr(time)) return false
  const startMin = minutesOf(time)
  return dayWindows(settings, date).some(
    (w) => startMin >= w.open && startMin + settings.diningDuration <= w.close
  )
}

/** Reservations on a date that occupy tables (optionally excluding one id). */
export function occupyingReservations(db, date, excludeId = null) {
  const rows = db
    .prepare(
      `SELECT id, time, table_ids FROM reservations
       WHERE date = ? AND status IN ('pending','confirmed','seated')`
    )
    .all(date)
  return excludeId === null ? rows : rows.filter((row) => row.id !== excludeId)
}

function busyTableIdsAt(db, settings, { date, time, excludeId }) {
  const busy = new Set()
  const startMin = minutesOf(time)
  const duration = settings.diningDuration
  for (const row of occupyingReservations(db, date, excludeId)) {
    const existingStart = minutesOf(row.time)
    // time overlap in minutes-from-midnight
    if (existingStart < startMin + duration && startMin < existingStart + duration) {
      for (const id of parseTableIds(row.table_ids)) busy.add(id)
    }
  }
  return busy
}

/**
 * Auto-allocation for a party at date+time. Returns an array of table ids or
 * null when the slot is Full. `settings` may be passed to avoid re-reading.
 */
export function allocateTables(db, { date, time, guests, excludeId = null, settings = null }) {
  const cfg = settings ?? getSettings(db)
  const busy = busyTableIdsAt(db, cfg, { date, time, excludeId })
  const free = db
    .prepare('SELECT id, capacity FROM dining_tables WHERE active = 1 ORDER BY id')
    .all()
    .filter((t) => !busy.has(t.id))

  // best-fit single table: smallest active capacity ≥ guests (ties → lowest id)
  let best = null
  for (const table of free) {
    if (table.capacity < guests) continue
    if (!best || table.capacity < best.capacity) best = table
  }
  if (best) return [best.id]

  // combinations of 2–3 tables: fewest tables, then smallest total capacity,
  // deterministic by id (free is sorted by id and we enumerate in order).
  for (let size = 2; size <= 3 && !best; size++) {
    const combo = []
    let bestTotal = Infinity
    const visit = (start, depth) => {
      if (depth === size) {
        const total = combo.reduce((sum, t) => sum + t.capacity, 0)
        if (total >= guests && total < bestTotal) {
          bestTotal = total
          best = combo.map((t) => t.id)
        }
        return
      }
      for (let i = start; i <= free.length - (size - depth); i++) {
        combo.push(free[i])
        visit(i + 1, depth + 1)
        combo.pop()
      }
    }
    visit(0, 0)
  }
  return best
}

/**
 * Availability for a date + party size: every future candidate slot with a
 * boolean. Table details NEVER leave this module.
 */
export function availableSlots(db, { date, guests }) {
  const settings = getSettings(db)
  if (!withinBookingWindow(settings, date)) return []
  const nowMs = istNowMs()
  const out = []
  for (const slot of candidateSlots(settings, date)) {
    if (slotStartMs(date, slot.time) <= nowMs) continue // past slots are not offered
    out.push({
      time: slot.time,
      available: allocateTables(db, { date, time: slot.time, guests, settings }) !== null,
    })
  }
  return out
}

/**
 * Manual table assignment (admin): tables must exist, be active, seat the
 * party and not overlap other occupying reservations. Returns null when the
 * assignment is fine, otherwise a human-readable problem string.
 */
export function manualTablesProblem(db, { date, time, guests, tableIds, excludeId = null, settings = null }) {
  const cfg = settings ?? getSettings(db)
  if (!Array.isArray(tableIds) || tableIds.length === 0) return 'No tables selected'
  const ids = [...new Set(tableIds)]
  if (ids.some((id) => !Number.isInteger(id))) return 'Invalid table id'
  const rows = db
    .prepare(`SELECT id, capacity, active FROM dining_tables WHERE id IN (${ids.map(() => '?').join(',')})`)
    .all(...ids)
  if (rows.length !== ids.length) return 'One or more selected tables do not exist'
  if (rows.some((t) => t.active !== 1)) return 'One or more selected tables are inactive'
  const capacity = rows.reduce((sum, t) => sum + t.capacity, 0)
  if (capacity < guests) return 'Selected tables cannot seat this party size'
  const startMin = minutesOf(time)
  const duration = cfg.diningDuration
  for (const row of occupyingReservations(db, date, excludeId)) {
    const shared = parseTableIds(row.table_ids).some((id) => ids.includes(id))
    if (!shared) continue
    const existingStart = minutesOf(row.time)
    if (existingStart < startMin + duration && startMin < existingStart + duration) {
      return 'Selected tables overlap with another reservation'
    }
  }
  return null
}

/** Recover the original booking after a lost HTTP response. Never disclose
 * a reference unless the retry key AND normalized reservation fields match. */
export function reservationFingerprint(params) {
  return createHash('sha256').update(JSON.stringify([params.name,params.phone,params.guests,params.date,params.time,params.notes??''])).digest('hex')
}
export function existingReservationRequest(db, requestId, fingerprint) {
  if (!requestId) return null
  const row=db.prepare('SELECT r.id,r.ref,r.status,r.date,r.time,r.guests,r.table_ids,q.fingerprint FROM reservation_requests q JOIN reservations r ON r.id=q.reservation_id WHERE q.request_id=?').get(requestId)
  if (!row) return null
  if (row.fingerprint!==fingerprint) return {conflict:true}
  return {id:row.id,ref:row.ref,status:row.status,date:row.date,time:row.time,guests:row.guests,tableIds:parseTableIds(row.table_ids),replayed:true}
}

/**
 * Allocate + INSERT in one BEGIN IMMEDIATE transaction, so two simultaneous
 * requests can never double-book. `tableIds` may be forced (admin override);
 * when null the tables are auto-allocated. Returns { id, ref, tableIds } or
 * null when the slot is Full. The ref is retried on (very unlikely) collision.
 */
export function insertReservation(
  db,
  { name, phone, guests, date, time, notes = '', source, status = 'pending', tableIds = null, requestId = null }
) {
  const insert = db.prepare(`
    INSERT INTO reservations (ref, name, phone, guests, date, time, status, table_ids, source, notes, created_at, updated_at)
    VALUES (@ref, @name, @phone, @guests, @date, @time, @status, @table_ids, @source, @notes, @created_at, @updated_at)
  `)
  return withImmediateTransaction(db, (params) => {
    const fingerprint=reservationFingerprint(params)
    const existing=existingReservationRequest(db,params.requestId,fingerprint)
    if(existing) return existing
    let ids = params.tableIds
    if (ids === null) {
      ids = allocateTables(db, { date: params.date, time: params.time, guests: params.guests })
      if (ids === null) return null // Full
    }
    const nowIso = new Date().toISOString()
    for (let attempt = 0; attempt < 8; attempt++) {
      const ref = makeRef()
      try {
        const info = insert.run({
          ref,
          name: params.name,
          phone: params.phone,
          guests: params.guests,
          date: params.date,
          time: params.time,
          status: params.status,
          table_ids: JSON.stringify(ids),
          source: params.source,
          notes: params.notes,
          created_at: nowIso,
          updated_at: nowIso,
        })
        if(params.requestId) db.prepare('INSERT INTO reservation_requests(request_id,reservation_id,fingerprint) VALUES (?,?,?)').run(params.requestId,info.lastInsertRowid,fingerprint)
        return { id: Number(info.lastInsertRowid), ref, tableIds: ids }
      } catch (err) {
        if (err && err.code === 'ERR_SQLITE_ERROR' && err.errcode === 2067) continue // ref collision → retry
        throw err
      }
    }
    return null
  }, { name, phone, guests, date, time, notes, source, status, tableIds, requestId })
}
