/**
 * display.js — presentation metadata + tiny formatting helpers shared by the
 * admin screens (no components live here; see ui.jsx for those).
 */

export const RESERVATION_STATUSES = [
  'pending',
  'confirmed',
  'seated',
  'completed',
  'cancelled',
  'no_show',
]

/** Statuses that hold tables (same as the server's occupancy rule). */
export const OCCUPYING_STATUSES = ['pending', 'confirmed', 'seated']

export const STATUS_META = {
  pending: { label: 'Pending', badge: 'badge badge-pending' },
  confirmed: { label: 'Confirmed', badge: 'badge badge-confirmed' },
  seated: { label: 'Seated', badge: 'badge badge-seated' },
  completed: { label: 'Completed', badge: 'badge badge-completed' },
  cancelled: { label: 'Cancelled', badge: 'badge badge-cancelled' },
  no_show: { label: 'No-show', badge: 'badge badge-no_show' },
}

/** One-tap status moves offered on a row (Edit/Assign are separate). */
export const NEXT_ACTIONS = {
  pending: ['confirm', 'cancel'],
  confirmed: ['seat', 'no_show', 'cancel'],
  seated: ['complete', 'no_show'],
  completed: ['reopen'],
  cancelled: ['reopen'],
  no_show: ['reopen'],
}

export const ACTION_META = {
  confirm: { label: 'Confirm', status: 'confirmed', busyLabel: 'Confirming…' },
  seat: { label: 'Seat', status: 'seated', busyLabel: 'Seating…' },
  complete: { label: 'Complete', status: 'completed', busyLabel: 'Completing…' },
  no_show: { label: 'No-show', status: 'no_show', busyLabel: 'Saving…' },
  cancel: { label: 'Cancel', status: 'cancelled', busyLabel: 'Cancelling…' },
  reopen: { label: 'Reopen', status: 'pending', busyLabel: 'Reopening…' },
}

/** Statuses that can still be edited/reassigned (they occupy tables). */
export function isActionable(status) {
  return status === 'pending' || status === 'confirmed' || status === 'seated'
}

/** "T2 + T5" from tableIds + the tables list. */
export function tableLabelsFor(tableIds, tablesById) {
  if (!Array.isArray(tableIds) || tableIds.length === 0) return '—'
  const labels = tableIds
    .map((id) => tablesById?.get(Number(id))?.label ?? `#${id}`)
    .filter(Boolean)
  return labels.length > 0 ? labels.join(' + ') : '—'
}

/** "2 guests" / "1 guest". */
export function guestsWord(count) {
  return `${count} ${Number(count) === 1 ? 'guest' : 'guests'}`
}

/** Price as "₹120" (or "—" when unset). */
export function priceText(price) {
  return typeof price === 'number' ? `₹${price}` : '—'
}

/** Indian mobile display: "98765 43210". */
export function phoneDisplay(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '')
  const ten = digits.length > 10 ? digits.slice(-10) : digits
  if (ten.length !== 10) return phone
  return `${ten.slice(0, 5)} ${ten.slice(5)}`
}

/** Strip an Indian phone down to 10 digits (drops +91/0 prefix). */
export function normalizePhoneInput(value) {
  let digits = String(value ?? '').replace(/\D/g, '')
  if (digits.length > 10 && (digits.startsWith('91') || digits.startsWith('0'))) {
    digits = digits.replace(/^(?:91|0)/, '')
  }
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  return digits
}

export function isValidIndianMobile(value) {
  return /^[6-9]\d{9}$/.test(normalizePhoneInput(value))
}

export const SOURCE_LABELS = { web: 'Website', manual: 'Manual', whatsapp: 'WhatsApp' }
