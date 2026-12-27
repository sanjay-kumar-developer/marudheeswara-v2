/**
 * ist.js — Asia/Kolkata (IST = UTC+5:30, fixed, no DST) wall-clock helpers.
 *
 * The server NEVER relies on process.env.TZ being set. Instead the epoch is
 * shifted by +5:30 and read back with the UTC getters: the UTC readings of
 * `new Date(Date.now() + 330 * 60000)` ARE the current IST wall clock.
 *
 * Dates are stored as "YYYY-MM-DD" strings and times as "HH:mm" strings.
 */

export const IST_OFFSET_MS = 330 * 60000 // +5:30, fixed (India has no DST)

/** Epoch ms that, read with the UTC getters, equals the current IST wall clock. */
export function istNowMs() {
  return Date.now() + IST_OFFSET_MS
}

/** IST "today" as YYYY-MM-DD. */
export function istTodayStr() {
  return new Date(istNowMs()).toISOString().slice(0, 10)
}

/** IST wall clock of a shifted epoch as { date, time }. */
export function istDateAndTime(ms = istNowMs()) {
  const d = new Date(ms)
  return {
    date: d.toISOString().slice(0, 10),
    time: minutesToHHMM(d.getUTCHours() * 60 + d.getUTCMinutes()),
  }
}

/** Strict YYYY-MM-DD that is also a real calendar date. */
export function isValidDateStr(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === value
}

/** Strict HH:mm (24-hour, zero-padded). */
export function isValidTimeStr(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

/** UTC midnight (ms) of a YYYY-MM-DD date — the shared IST wall-clock frame. */
export function dateStrToUtcMs(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

/** Weekday (0 = Sunday … 6 = Saturday) of a YYYY-MM-DD string. */
export function weekdayOf(dateStr) {
  return new Date(dateStrToUtcMs(dateStr)).getUTCDay()
}

/** dateStr + n days, as YYYY-MM-DD. */
export function addDays(dateStr, n) {
  return new Date(dateStrToUtcMs(dateStr) + n * 86400000).toISOString().slice(0, 10)
}

/** Signed day difference `to - from` between two YYYY-MM-DD strings. */
export function daysBetween(fromStr, toStr) {
  return Math.round((dateStrToUtcMs(toStr) - dateStrToUtcMs(fromStr)) / 86400000)
}

/** "HH:mm" → minutes from midnight. */
export function minutesOf(timeStr) {
  const [h, m] = timeStr.split(':').map(Number)
  return h * 60 + m
}

/** Minutes from midnight → "HH:mm". */
export function minutesToHHMM(mins) {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Epoch ms (IST wall-clock frame) at which a date+time slot starts. */
export function slotStartMs(dateStr, timeStr) {
  return dateStrToUtcMs(dateStr) + minutesOf(timeStr) * 60000
}
