/**
 * helpers.js — shared test utilities: a fresh temp DB + seeded app on an
 * ephemeral port, login helper, and a stable "next open slot" picker.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../src/app.js'
import { seedDatabase } from '../seed.js'
import { getSettings } from '../src/db.js'
import { dayWindows } from '../src/allocation.js'
import { addDays, istTodayStr, minutesToHHMM } from '../src/ist.js'

export const ADMIN_TEST_PASSWORD = 'correct-horse-battery'

/**
 * Start a test server: fresh temp DB (seeded), rate limiter off by default,
 * listening on an ephemeral port. Always `await t.close()` when done.
 */
export async function startTestServer(options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'marudheeswara-test-'))
  const dbPath = join(dir, 'test.db')
  const app = createApp({
    dbPath,
    rateLimit: options.rateLimit ?? false,
    adminPassword: options.adminPassword ?? ADMIN_TEST_PASSWORD,
  })
  seedDatabase(app.locals.db)
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const baseUrl = `http://127.0.0.1:${server.address().port}`
  return {
    app,
    server,
    baseUrl,
    db: app.locals.db,
    async close() {
      server.closeAllConnections?.()
      await new Promise((resolve) => server.close(resolve))
      app.locals.db.close()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

/** Log in as admin; returns the { res, cookie } pair (cookie for headers). */
export async function loginAdmin(baseUrl, password = ADMIN_TEST_PASSWORD) {
  const res = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password }),
  })
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : []
  const cookie = setCookies.map((c) => c.split(';')[0]).join('; ')
  return { res, cookie }
}

/** fetch() init for a JSON POST/PATCH body. */
export function jsonInit(method, body, extraHeaders = {}) {
  return {
    method,
    headers: { 'content-type': 'application/json', ...extraHeaders },
    body: JSON.stringify(body),
  }
}

/**
 * A stable bookable slot: the window-open time of the first OPEN day after
 * today (IST) within the next 7 days (sample hours: only Monday is closed).
 */
export function nextOpenSlot(db) {
  const settings = getSettings(db)
  const today = istTodayStr()
  for (let i = 1; i <= 7; i++) {
    const date = addDays(today, i)
    const windows = dayWindows(settings, date)
    if (windows.length > 0) return { date, time: minutesToHHMM(windows[0].open) }
  }
  throw new Error('No open day found within 7 days — sample hours open 6 days a week')
}

/** A reservation body for the given slot. */
export function reservationBody(slot, overrides = {}) {
  return {
    name: 'Arjun Kumar',
    phone: '+91 98765 43210',
    guests: 4,
    date: slot.date,
    time: slot.time,
    notes: '',
    ...overrides,
  }
}

/** Direct DB insert of a reservation row (no validation — for setup). */
export function insertReservationRow(db, row) {
  const nowIso = new Date().toISOString()
  db.prepare(
    `INSERT INTO reservations (ref, name, phone, guests, date, time, status, table_ids, source, notes, created_at, updated_at)
     VALUES (@ref, @name, @phone, @guests, @date, @time, @status, @table_ids, @source, @notes, @created_at, @updated_at)`
  ).run({
    name: 'Setup Row',
    phone: '9876543210',
    guests: 2,
    status: 'confirmed',
    table_ids: '[]',
    source: 'manual',
    notes: '',
    created_at: nowIso,
    updated_at: nowIso,
    ...row,
  })
}
