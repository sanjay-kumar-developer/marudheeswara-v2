import { site } from '../data/site'

/** https://wa.me/<number>?text=<urlencoded message> — number overridable so
 *  components can prefer the live API contact (v6 Part D). */
export function whatsappLink(message, number = site.whatsappNumber) {
  const digits = String(number || '').replace(/\D/g, '')
  const text = encodeURIComponent(message)
  return `https://wa.me/${digits === '919876543210' ? '' : digits}?text=${text}`
}

export function configuredWhatsappNumber(number) {
  const digits = String(number || '').replace(/\D/g, '')
  if (/^[6-9]\d{9}$/.test(digits)) return digits === '9876543210' ? null : '91'+digits
  return /^[1-9]\d{9,14}$/.test(digits) && digits !== '919876543210' ? digits : null
}

export function whatsappDefaultMessage(t) {
  // t = current i18n dict; keep it simple so it works in both languages
  return t.lang === 'ta' ? 'வணக்கம் மருதீஸ்வரா!' : 'Hello Marudheeswara!'
}

/** tel: link from a raw digits string (country code first) or null when empty. */
export function telLinkOf(number) {
  const digits = String(number || '').replace(/\D/g, '')
  return digits && digits !== '919876543210' ? `tel:+${digits}` : null
}

/** v5 default — the WhatsApp number doubles as the call number (demo). */
export function telLink() {
  return telLinkOf(site.whatsappNumber)
}

/** Directions URL — config override or the site.js search link. */
export function directionsLinkOf(url) {
  return url || site.directionsUrl
}

export function directionsLink() {
  return site.directionsUrl
}

/** Compose the order message: clean list of dishes + quantities (no prices unless enabled). */
export function buildOrderMessage(lines, intro) {
  const body = lines
    .map((l) => `• ${l.name}${l.qty > 1 ? ` × ${l.qty}` : ''}${l.price ? ` — ₹${l.price}` : ''}`)
    .join('\n')
  return `${intro}\n\n${body}\n`
}

/** Compose the reservation message (v6: real booking reference when booked
 *  online; no reference in WhatsApp-only fallback mode). */
export function buildReservationMessage({ name, guests, date, time, phone, ref, t }) {
  const parts = [
    ref ? (t.lang === 'ta' ? 'வணக்கம் மருதீஸ்வரா! இணையத்தில் அளித்த முன்பதிவின் நிலையை உறுதிப்படுத்தவும்.' : 'Hello Marudheeswara! Please confirm the status of my online reservation below.') : (t.lang === 'ta' ? 'வணக்கம் மருதீஸ்வரா! மேசை முன்பதிவு செய்ய விரும்புகிறேன்.' : 'Hello Marudheeswara! I would like to reserve a table.'),
    '',
    `${t.beyond.reserve.name}: ${name}`,
    `${t.beyond.reserve.summaryDate}: ${date}`,
    `${t.beyond.reserve.summaryTime}: ${time}`,
    `${t.beyond.reserve.summaryGuests}: ${guests}`,
  ]
  if (phone) parts.push(`${t.beyond.reserve.phone}: ${phone}`)
  if (ref) parts.push(`${t.beyond.reserve.refLabel}: ${ref}`)
  return parts.join('\n')
}
