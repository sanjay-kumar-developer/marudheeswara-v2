/**
 * time.js — IST wall-clock helpers (mirrors server/src/ist.js) plus pure
 * formatting and slot maths. Everything here is deterministic per input:
 * impure "now" calls live in effects/handlers, never during render.
 */

export const IST_OFFSET_MS = 330 * 60000 // IST = UTC+5:30, no DST

/** Epoch ms that, read with the UTC getters, equals the current IST clock. */
export function istNowMs() {
  return Date.now() + IST_OFFSET_MS
}

/** IST "today" as YYYY-MM-DD. */
export function istTodayStr() {
  return new Date(istNowMs()).toISOString().slice(0, 10)
}

/** Captured once at admin-chunk load — used to seed state without impure renders. */
export const BOOT_TODAY = istTodayStr()

/** UTC midnight (ms) of a YYYY-MM-DD string — the shared IST wall-clock frame. */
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

/** Strict-ish YYYY-MM-DD check (shape + real calendar date). */
export function isValidDateStr(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === value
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

/** Do two visits overlap, given the shared dining duration (minutes)? */
export function timesOverlap(startA, startB, duration) {
  return startA < startB + duration && startB < startA + duration
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2025-12-23" → "Tue 23 Dec". */
export function dayLabel(dateStr) {
  const d = new Date(dateStrToUtcMs(dateStr))
  return `${DAY_NAMES[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]}`
}

/** "2025-12-23" → "Tue 23" (chart ticks). */
export function dayLabelShort(dateStr) {
  const d = new Date(dateStrToUtcMs(dateStr))
  return `${DAY_NAMES[d.getUTCDay()]} ${d.getUTCDate()}`
}

/** Long weekday name, e.g. "Tuesday". */
export function weekdayName(weekdayIndex) {
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekdayIndex]
}

/** Format an ISO timestamp as IST "HH:mm" (tabular-friendly). */
export function clockOfIso(iso) {
  try {
    return new Date(new Date(iso).getTime() + IST_OFFSET_MS).toISOString().slice(11, 16)
  } catch {
    return ''
  }
}

/** Service windows (minutes) of a date from settings hours; [] when closed. */
export function dayWindows(hours, dateStr) {
  const day = hours?.[String(weekdayOf(dateStr))]
  if (!day || day.closed || !Array.isArray(day.windows)) return []
  const out = []
  for (const w of day.windows) {
    if (!/^[0-2]\d:[0-5]\d$/.test(w?.open ?? '') || !/^[0-2]\d:[0-5]\d$/.test(w?.close ?? '')) continue
    out.push({ open: minutesOf(w.open), close: minutesOf(w.close) })
  }
  return out
}

/**
 * Candidate start times for a date (aligned to slotInterval from each window
 * open, respecting diningDuration + lastSeatingBuffer) — mirrors the server's
 * candidateSlots() so the allocation grid matches the booking grid exactly.
 */
export function daySlotTimes({ hours, slotInterval, diningDuration, lastSeatingBuffer }, dateStr) {
  const step = Number.isInteger(slotInterval) && slotInterval > 0 ? slotInterval : 30
  const duration = Number.isInteger(diningDuration) && diningDuration > 0 ? diningDuration : 90
  const buffer = Number.isInteger(lastSeatingBuffer) && lastSeatingBuffer >= 0 ? lastSeatingBuffer : 0
  const seen = new Set()
  const out = []
  for (const w of dayWindows(hours, dateStr)) {
    const lastStart = w.close - duration - buffer
    for (let t = w.open; t <= lastStart; t += step) {
      if (seen.has(t)) continue
      seen.add(t)
      out.push(minutesToHHMM(t))
    }
  }
  return out
}
