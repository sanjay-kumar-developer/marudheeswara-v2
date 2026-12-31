import { useEffect, useMemo, useRef, useState } from 'react'
import { MapPin, Phone, Clock3, Minus, Plus, CalendarCheck, CheckCircle2, Search } from 'lucide-react'
import { site } from '../data/site'
import { useLang, useL } from '../i18n/hooks'
import { useSiteData } from '../hooks/useSiteData'
import Reveal from '../components/Reveal'
import { WhatsAppGlyph } from '../components/Glyphs'
import { apiPost, apiGetResult } from '../lib/api'
import { whatsappLink, whatsappDefaultMessage, telLinkOf, directionsLinkOf, buildReservationMessage, configuredWhatsappNumber } from '../lib/whatsapp'

/**
 * Section 5 — "Beyond the Food" (maroon-night dark sheet).
 * The ambience gallery as vertical expanding slats, the reservation card —
 * live online booking through the API when reachable (v6 Part D): open days
 * within the booking window, real availability per date + party size with
 * Full slots labelled, a real booking reference on success, and a "Track my
 * booking" lookup with cancellation. When the API is unreachable the card
 * works exactly as in v5 — sample slots, WhatsApp-composed request — with a
 * subtle note. The visit column renders ONLY what the config (or site.js
 * fallback) actually provides.
 */

/* ---- IST helpers (mirror the server's Asia/Kolkata logic) ------------ */

function istNow() {
  return new Date(Date.now() + 330 * 60000) /* IST = UTC+5:30, no DST */
}

function weekdayOf(dateStr) {
  return new Date(`${dateStr}T00:00:00Z`).getUTCDay()
}

/** Day chips: open days within the booking window (IST). Falls back to every
 *  day of the window when no live hours exist (v5 behaviour). */
function makeOpenDays(config, lang) {
  const days = []
  const today = istNow()
  const loc = lang === 'ta' ? 'ta-IN' : 'en-IN'
  const window = Math.max(1, Math.min(30, config?.bookingWindowDays ?? 14))
  for (let i = 0; i < window; i++) {
    const d = new Date(today)
    d.setUTCDate(today.getUTCDate() + i)
    const iso = d.toISOString().slice(0, 10)
    const day = config?.hours?.[String(weekdayOf(iso))]
    if (config && day && (day.closed || !Array.isArray(day.windows) || day.windows.length === 0)) continue
    days.push({
      iso,
      label: new Intl.DateTimeFormat(loc, { weekday: 'short', timeZone: 'UTC' }).format(d),
      num: new Intl.DateTimeFormat(loc, { day: 'numeric', timeZone: 'UTC' }).format(d),
      month: new Intl.DateTimeFormat(loc, { month: 'short', timeZone: 'UTC' }).format(d),
    })
  }
  return days
}

export default function Beyond() {
  const {lang}=useLang()
  const ta=lang==='ta'
  return <section id="beyond" className="venue-visit relative text-jasmine" aria-labelledby="venue-visit-title">
    <div className="venue-wrap">
      <div className="venue-visit-heading">
        <Reveal>
          <p className="venue-eyebrow"><span className="venue-line"/>{ta?'வருகைக்கு தயாராகுங்கள்':'Your visit'}</p>
          <h2 id="venue-visit-title" className="venue-display">{ta?<>ஒரு மேசை.<br/><em>பல நினைவுகள்.</em></>:<>Join us <em>in Madurai.</em></>}</h2>
        </Reveal>
        <Reveal><p>{ta?'மருதீஸ்வராவில் உணவுக்கு அப்பால் கலை, மரபு, விருந்தோம்பல் ஆகியவற்றை நேரில் அனுபவியுங்கள். உங்கள் வருகையைத் திட்டமிடுங்கள்.':'Find us in Iyer Bungalow on Kannanenthal Main Road. Bring the whole family or settle in for a quiet meal for two.'}</p></Reveal>
      </div>
      <div className="venue-visit-grid">
        <div className="min-w-0 flex flex-col gap-5">
          <Reveal variant="up" id="reserve" className="min-w-0"><ReserveCard/></Reveal>
          <TrackBookingSlot/>
        </div>
        <Reveal className="venue-visit-aside" delay={0.1}>
          <figure className="venue-visit-photo"><img src="/images/venue/heritage-room.webp" width="800" height="600" alt={ta?'மருதீஸ்வராவின் சுவர் ஓவியங்களும் விளக்குகளும்':'Marudheeswara dining room with historical wall art and chandeliers'} loading="lazy" decoding="async"/><figcaption>{ta?'மருதீஸ்வரா · ஐயர் பங்களா':'Marudheeswara · Iyer Bungalow'}</figcaption></figure>
          <VisitCard/>
        </Reveal>
      </div>
    </div>
  </section>
}
/* ------------------------------------------------------------------ */
/*  Reservation card — live booking when the API is reachable          */
/* ------------------------------------------------------------------ */
function ReserveCard() {
  const { t, lang } = useLang()
  const { apiOnline, config, loading } = useSiteData()
  const days = useMemo(() => makeOpenDays(config, lang), [config, lang])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [guests, setGuests] = useState(2)
  const [day, setDay] = useState(days[0]?.iso ?? '')
  const [time, setTime] = useState('')
  const [error, setError] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const request = useRef(null)
  const [retryFingerprint,setRetryFingerprint] = useState('')
  const busy = useRef(false)
  const [slotRetry, setSlotRetry] = useState(0)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(null) // { ref, day, time, guests } (ref null in WhatsApp-only mode)
  const [slotsFor, setSlotsFor] = useState('')
  const [slots, setSlots] = useState(null) // null = not loaded / sample slots
  const [slotsFailed, setSlotsFailed] = useState(false)
  /* keep the selected day/time valid when the day list changes (config
     load) — the reset happens in the click handlers, so nothing synchronous
     is set inside the effect */
  useEffect(() => {
    if (days.length && !days.some((d) => d.iso === day)) {
      const id = setTimeout(() => {
        setDay(days[0].iso)
        setTime('')
      }, 0)
      return () => clearTimeout(id)
    }
    return undefined
  }, [days]) // eslint-disable-line react-hooks/exhaustive-deps

  /* live availability for the chosen date + party size — all state updates
     happen inside the async callback (no sync setState in the effect body) */
  useEffect(() => {
    if (!apiOnline || !day) return undefined
    let alive = true
    apiGetResult(`/api/public/availability?date=${day}&guests=${guests}`).then((res) => {
      if (!alive) return
      setSlotsFor(day+':'+guests)
      if (res && res.ok && Array.isArray(res.data?.slots)) {
        setSlotsFailed(false)
        setSlots(res.data.slots)
      } else {
        /* Never substitute fake availability for a failed live request. */
        setSlots(null)
        setSlotsFailed(true)
      }
    })
    return () => {
      alive = false
    }
  }, [apiOnline, day, guests, slotRetry])

  const currentSlots = slotsFor === day+':'+guests
  const liveSlots = apiOnline && currentSlots && slots !== null && !slotsFailed
  const slotsLoading = apiOnline && (!currentSlots || (slots === null && !slotsFailed))
  const timeList = liveSlots
    ? slots
    : apiOnline ? [] : site.reservation.timeSlots.map((s) => ({ time: s, available: true }))

  const chosen = days.find((d) => d.iso === day)
  const dayLabel = chosen ? `${chosen.label}, ${chosen.num} ${chosen.month}` : day

  const waNumber = configuredWhatsappNumber(config?.contact?.whatsapp)
  const normalizedPhone = phone.replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '')
  const payload = { name: name.trim(), phone: normalizedPhone, guests, date: day, time, notes: '', honeypot: '' }
  const fingerprint = JSON.stringify(payload)
  const retrying = bookingError === 'uncertain' && retryFingerprint === fingerprint
  const whatsappMessage = (record) => buildReservationMessage({
    name: record.name, guests: record.guests, date: record.date, time: record.time,
    phone: record.phone, ref: record.ref, t,
  })

  const submit = async (e) => {
    e.preventDefault()
    if (busy.current || loading || (!retrying && apiOnline && !liveSlots)) return
    if (payload.name.length < 2 || !/^[6-9]\d{9}$/.test(normalizedPhone) || !day || !time) {
      setError(true)
      return
    }
    setError(false)
    setBookingError('')
    if (!apiOnline && !retrying) {
      if (!waNumber) { setSent({ ...payload, preview:true, day:dayLabel }); return }
      const record = { ...payload, ref: null, day: dayLabel }
      window.open(whatsappLink(whatsappMessage(record), waNumber), '_blank', 'noopener')
      setSent(record)
      return
    }
    if (!request.current || request.current.fingerprint !== fingerprint) {
      request.current = { fingerprint, id: globalThis.crypto?.randomUUID?.() ??
        Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join('') }
    }
    // Pre-open in the original click to avoid popup blockers. Only navigate
    // after the DB returns a real reference; no message is sent automatically.
    const popup = waNumber ? window.open('about:blank', '_blank') : null
    if (popup) popup.opener = null
    busy.current = true
    setSending(true)
    try {
      const res = await apiPost('/api/public/reservations', { ...payload, requestId: request.current.id })
      if (res?.ok && res.data?.ref) {
        const record = { ...payload, ...res.data, day: dayLabel }
        setSent(record)
        if (popup && !popup.closed) popup.location.replace(whatsappLink(whatsappMessage(record), waNumber))
      } else {
        popup?.close()
        const uncertain = !res || (res.ok && !res.data?.ref) || (res.status >= 500 && res.data?.error?.code !== 'BOOKINGS_CLOSED')
        setRetryFingerprint(uncertain ? fingerprint : '')
        setBookingError(uncertain ? 'uncertain' : 'bookingError')
        if (res?.status === 409) setSlotRetry(n=>n+1)
      }
    } finally {
      busy.current = false
      setSending(false)
    }
  }

  const chipBase = 'chip chip-sm'

  return (
    <div
      className="overflow-hidden rounded-none border border-brass/30 bg-[#342925] shadow-[0_30px_70px_-40px_rgba(0,0,0,0.8)]"
      style={{ colorScheme: 'dark' }}
    >
      <div className="venue-reservation-inner">
        {/* form side */}
        <div className="min-w-0 p-6 sm:p-8">
          {sent ? (
            <div className="flex min-h-[420px] flex-col items-start justify-center">
              <CheckCircle2 size={30} className="text-turmeric" aria-hidden="true" />
              <h3 className="text-h3 mt-4 text-jasmine">{sent.preview ? (lang==='ta'?'முன்பதிவு முன்னோட்டம்':'Reservation preview') : sent.ref ? t.beyond.reserve.successTitle : t.beyond.reserve.offlineTitle}</h3>
              <p className="mt-2 text-sm leading-relaxed text-sand">{sent.preview ? (lang==='ta'?'இது மாதிரி மட்டுமே. கோரிக்கை அனுப்பப்படவில்லை.':'Demo only. No reservation was saved or sent.') : sent.ref ? t.beyond.reserve.successBody : t.beyond.reserve.offlineBody}</p>
              {sent.ref && (
                <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-brass/40 bg-night/50 px-3 py-1.5 text-[11px] font-bold tracking-[0.16em] text-gold-light uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-turmeric" aria-hidden="true" />
                  {t.beyond.reserve.status[sent.status] ?? t.beyond.reserve.status.pending}
                </p>
              )}
              <div className="mt-6 w-full rounded-2xl border border-dashed border-brass/45 p-4">
                {sent.ref && (
                  <>
                    <p className="text-[10px] font-bold tracking-[0.2em] text-sand/70 uppercase">
                      {t.beyond.reserve.refLabel}
                    </p>
                    <p className="font-brand mt-1 text-3xl tracking-wide text-gold-light">{sent.ref}</p>
                  </>
                )}
                <dl className="mt-4 space-y-1.5 text-[13px] text-sand">
                  <div className="flex justify-between gap-4">
                    <dt className="text-sand/70">{t.beyond.reserve.summaryDate}</dt>
                    <dd>{sent.day}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-sand/70">{t.beyond.reserve.summaryTime}</dt>
                    <dd>{sent.time}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-sand/70">{t.beyond.reserve.summaryGuests}</dt>
                    <dd>{sent.guests}</dd>
                  </div>
                </dl>
              </div>
              {sent.ref && !waNumber && <p className="mt-4 text-sm text-sand">{t.beyond.reserve.noContactSaved}</p>}
              <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row">
                {waNumber && (
                  <a
                    href={whatsappLink(whatsappMessage(sent), waNumber)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-base btn-primary flex-1 text-sm"
                  >
                    <WhatsAppGlyph size={15} />
                    {t.beyond.reserve.confirmWa}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => { setSent(null); request.current = null; setTime('') }}
                  className="btn-base btn-outline flex-1 text-sm text-jasmine"
                >
                  {t.beyond.reserve.another}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <h3 className="text-h2 text-jasmine" data-skew>
                {t.beyond.reserve.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-sand">{apiOnline?t.beyond.reserve.body:(lang==='ta'?'நாள், நேரம் மற்றும் விருந்தினர்களின் எண்ணிக்கையைத் தேர்ந்தெடுக்கவும்.':'Choose a date, time and party size.')}</p>

              {!apiOnline && !loading && (
                <p className="mt-4 rounded-xl border border-brass/30 bg-night/40 px-4 py-3 text-[12.5px] leading-relaxed text-sand/85">
                  {waNumber?t.beyond.reserve.offlineNote:(lang==='ta'?'மாதிரி மட்டும். முன்பதிவு செய்யப்படாது.':'Demo only. Use sample details to preview a request. Nothing will be sent.')}
                </p>
              )}

              {/* day chips */}
              <fieldset className="mt-6">
                <legend className="mb-2 text-[11px] font-semibold tracking-[0.16em] text-sand/80 uppercase">
                  {t.beyond.reserve.date}
                </legend>
                <div className="relative">
                  <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [mask-image:linear-gradient(to_right,black_92%,transparent)]" data-lenis-prevent style={{ scrollbarWidth: 'none' }}>
                    {days.map((d) => (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => {
                          setDay(d.iso)
                          setTime('')
                        }}
                        aria-pressed={day === d.iso}
                        className={`${chipBase} chip-day ${
                          day === d.iso ? 'border-turmeric bg-turmeric text-night' : 'text-sand/85 hover:border-turmeric/60 hover:text-jasmine'
                        }`}
                      >
                        <span className="text-[10px] font-bold tracking-[0.1em] uppercase">{d.label}</span>
                        <span className="text-[15px] leading-tight font-bold">{d.num}</span>
                      </button>
                    ))}
                  </div>
                  {/* scroll affordance */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#342925] to-transparent"
                  />
                </div>
              </fieldset>

              {/* time chips — live availability when online */}
              <fieldset className="mt-4">
                <legend className="mb-2 flex flex-wrap items-baseline gap-2 text-[11px] font-semibold tracking-[0.16em] text-sand/80 uppercase">
                  {t.beyond.reserve.time}
                  {slotsLoading && <span className="text-sand/50">…</span>}
                  {!apiOnline && !slotsLoading && (
                    <span className="rounded-full bg-brass/20 px-2 py-0.5 text-[9px] font-bold tracking-[0.12em] text-gold-light uppercase">
                      {t.beyond.reserve.timeSample}
                    </span>
                  )}
                </legend>
                {apiOnline && slotsFailed && !slotsLoading && <div className="mb-3 text-sm text-sand" role="status">{t.beyond.reserve.slotsUnavailable} <button type="button" className="underline text-turmeric" onClick={()=>{setSlotsFailed(false);setSlotRetry(n=>n+1)}}>{t.beyond.reserve.retry}</button></div>}
                <div className="flex flex-wrap gap-1.5">
                  {timeList.map((slot) => {
                    const selected = time === slot.time
                    const full = liveSlots && slot.available === false
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        onClick={() => !full && !slotsLoading && setTime(slot.time)}
                        disabled={full || slotsLoading}
                        aria-pressed={selected}
                        className={`${chipBase} ${selected ? 'border-turmeric bg-turmeric text-night' : ''} ${
                          full
                            ? 'cursor-not-allowed border-brass/20 text-sand/35 line-through decoration-sand/30'
                            : selected
                              ? ''
                              : 'text-sand/85 hover:border-turmeric/60 hover:text-jasmine'
                        }`}
                      >
                        {slot.time}
                        {full && <span className="ml-1 text-[9px] font-bold tracking-[0.1em] uppercase">{t.beyond.reserve.full}</span>}
                      </button>
                    )
                  })}
                </div>
              </fieldset>

              {/* guests stepper */}
              <div className="mt-5">
                <p className="mb-2 text-[11px] font-semibold tracking-[0.16em] text-sand/80 uppercase">
                  {t.beyond.reserve.guests}
                </p>
                <div className="flex items-center gap-3" role="group" aria-label={t.beyond.reserve.guests}>
                  <button
                    type="button"
                    onClick={() => setGuests((g) => Math.max(1, g - 1))}
                    aria-label={t.beyond.reserve.fewer}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-brass/45 text-jasmine transition-colors hover:border-turmeric"
                  >
                    <Minus size={15} aria-hidden="true" />
                  </button>
                  <span className="w-8 text-center text-lg font-bold" aria-live="polite">
                    {guests}
                  </span>
                  <button
                    type="button"
                    onClick={() => setGuests((g) => Math.min(config?.maxPartySize ?? 12, g + 1))}
                    aria-label={t.beyond.reserve.more}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-brass/45 text-jasmine transition-colors hover:border-turmeric"
                  >
                    <Plus size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* name + phone */}
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="rv-name" className="mb-1.5 block text-[11px] font-semibold tracking-[0.16em] text-sand/80 uppercase">
                    {t.beyond.reserve.name}
                  </label>
                  <input
                    id="rv-name"
                    type="text"
                    autoComplete="name"
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.beyond.reserve.namePh}
                    aria-invalid={error && name.trim().length < 2}
                    className="min-h-11 w-full rounded-xl border border-brass/35 bg-night/40 px-4 py-3 text-[15px] text-jasmine transition-colors placeholder:text-sand/40 focus:border-turmeric focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="rv-phone" className="mb-1.5 block text-[11px] font-semibold tracking-[0.16em] text-sand/80 uppercase">
                    {t.beyond.reserve.phone}
                  </label>
                  <input
                    id="rv-phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t.beyond.reserve.phonePh}
                    aria-invalid={error && !/^[6-9]\d{9}$/.test(normalizedPhone)}
                    className="min-h-11 w-full rounded-xl border border-brass/35 bg-night/40 px-4 py-3 text-[15px] text-jasmine transition-colors placeholder:text-sand/40 focus:border-turmeric focus:outline-none"
                  />
                </div>
              </div>

              {/* honeypot (invisible to humans) */}
              <input
                type="text"
                name="company"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="pointer-events-none absolute h-0 w-0 opacity-0"
                value=""
                readOnly
              />

              {error && (
                <p role="alert" className="mt-4 text-sm font-medium text-turmeric">
                  {t.beyond.reserve.invalid}
                </p>
              )}
              {bookingError && (
                <p role="alert" className="mt-4 text-sm font-medium text-turmeric">
                  {t.beyond.reserve[bookingError]}
                </p>
              )}

              <button type="submit" disabled={sending || loading || (!retrying && apiOnline && (!liveSlots || slotsLoading))} className="btn-base btn-primary mt-6 w-full">
                <WhatsAppGlyph size={16} />
                {sending ? t.beyond.reserve.saving : retrying ? t.beyond.reserve.retry : apiOnline ? t.beyond.reserve.submitOnline : waNumber ? t.beyond.reserve.submit : (lang==='ta'?'முன்னோட்டம்':'Preview request')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Track my booking (live mode only)                                  */
/* ------------------------------------------------------------------ */
function TrackBookingSlot() {
  const { apiOnline } = useSiteData()
  if (!apiOnline) return null
  return (
    <Reveal variant="up">
      <TrackBooking />
    </Reveal>
  )
}

function TrackBooking() {
  const { t } = useLang()
  const [ref, setRef] = useState('')
  const [phone4, setPhone4] = useState('')
  const [result, setResult] = useState(null) // { ref, status, date, time, guests }
  const [notFound, setNotFound] = useState(false)
  const [busy, setBusy] = useState(false)
  const [armed, setArmed] = useState(false) // two-step cancel confirmation
  const [cancelMsg, setCancelMsg] = useState(null) // 'ok' | 'error'
  const tr = t.beyond.track

  const lookup = async (e) => {
    e.preventDefault()
    const cleanRef = ref.trim().toUpperCase()
    if (!cleanRef || phone4.trim().length < 4) {
      setNotFound(true)
      return
    }
    setBusy(true)
    setNotFound(false)
    setResult(null)
    setCancelMsg(null)
    const res = await apiGetResult(
      `/api/public/reservations/${encodeURIComponent(cleanRef)}?phone=${encodeURIComponent(phone4.trim())}`,
    )
    setBusy(false)
    if (res && res.ok) {
      setResult(res.data)
    } else {
      setNotFound(true)
    }
  }

  const cancel = async () => {
    if (!result || busy) return
    if (!armed) {
      setArmed(true)
      setTimeout(() => setArmed(false), 4000)
      return
    }
    setBusy(true)
    setArmed(false)
    const res = await apiPost(`/api/public/reservations/${encodeURIComponent(result.ref)}/cancel`, {
      phone: phone4.trim(),
    })
    setBusy(false)
    if (res && res.ok) {
      setResult({ ...result, status: 'cancelled' })
      setCancelMsg('ok')
    } else {
      setCancelMsg('error')
    }
  }

  const cancellable = result && (result.status === 'pending' || result.status === 'confirmed')

  return (
    <div className="rounded-3xl border border-brass/25 bg-night/35 p-6 sm:p-7">
      <p className="flex items-center gap-2 text-eyebrow text-sand/70">
        <Search size={13} className="text-brass" aria-hidden="true" />
        {tr.title}
      </p>
      <form onSubmit={lookup} noValidate className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="tk-ref" className="mb-1.5 block text-[11px] font-semibold tracking-[0.16em] text-sand/80 uppercase">
            {tr.ref}
          </label>
          <input
            id="tk-ref"
            type="text"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            placeholder="MRD-XXXXXX"
            className="min-h-11 w-full rounded-xl border border-brass/35 bg-night/40 px-4 py-3 text-[15px] tracking-wide text-jasmine transition-colors placeholder:text-sand/40 focus:border-turmeric focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="tk-phone" className="mb-1.5 block text-[11px] font-semibold tracking-[0.16em] text-sand/80 uppercase">
            {tr.phone}
          </label>
          <input
            id="tk-phone"
            type="tel"
            inputMode="numeric"
            maxLength={4}
            value={phone4}
            onChange={(e) => setPhone4(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="0000"
            className="min-h-11 w-full rounded-xl border border-brass/35 bg-night/40 px-4 py-3 text-[15px] tracking-wide text-jasmine transition-colors placeholder:text-sand/40 focus:border-turmeric focus:outline-none"
          />
        </div>
        <button type="submit" disabled={busy} className="btn-base btn-outline min-h-11 text-sm text-jasmine">
          {tr.submit}
        </button>
      </form>

      {notFound && <p className="mt-4 text-sm leading-relaxed text-sand/80">{tr.notFound}</p>}

      {result && (
        <div className="mt-5 rounded-2xl border border-brass/25 bg-[#342925] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-brand text-xl tracking-wide text-gold-light">{result.ref}</p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brass/40 bg-night/50 px-3 py-1 text-[10px] font-bold tracking-[0.16em] text-jasmine uppercase">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  result.status === 'confirmed' ? 'bg-leaf' : result.status === 'cancelled' || result.status === 'no_show' ? 'bg-kumkum' : 'bg-turmeric'
                }`}
                aria-hidden="true"
              />
              {t.beyond.reserve.status[result.status] ?? result.status}
            </span>
          </div>
          <dl className="mt-3 space-y-1.5 text-[13px] text-sand">
            <div className="flex justify-between gap-4">
              <dt className="text-sand/70">{t.beyond.reserve.summaryDate}</dt>
              <dd>{result.date}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-sand/70">{t.beyond.reserve.summaryTime}</dt>
              <dd>{result.time}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-sand/70">{t.beyond.reserve.summaryGuests}</dt>
              <dd>{result.guests}</dd>
            </div>
          </dl>
          {cancellable && (
            <button
              type="button"
              onClick={cancel}
              disabled={busy}
              className="btn-base btn-outline mt-4 w-full text-sm text-jasmine hover:border-kumkum hover:text-kumkum"
            >
              {armed ? tr.cancelConfirm : tr.cancel}
            </button>
          )}
          {cancelMsg === 'ok' && <p className="mt-3 text-sm text-[#9cc98a]">{tr.cancelledOk}</p>}
          {cancelMsg === 'error' && <p className="mt-3 text-sm leading-relaxed text-turmeric">{tr.cancelError}</p>}
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Visit / reach — renders only what the live config (or site.js)     */
/*  actually provides                                                  */
/* ------------------------------------------------------------------ */
function VisitCard() {
  const { t } = useLang()
  const L = useL()
  const { apiOnline, config } = useSiteData()
  const contact = config?.contact ?? {}
  const waNumber = configuredWhatsappNumber(contact.whatsapp || site.whatsappNumber)
  /* call number: live phone when set; in fallback mode the WhatsApp number
     (v5 behaviour); nothing when the API is online with no phone set */
  const phoneForCall = contact.phone || (apiOnline ? '' : site.whatsappNumber)
  const telHref = telLinkOf(phoneForCall)
  const dirUrl = directionsLinkOf(contact.directions)

  /* opening hours — only what is actually set (never invented) */
  const hours = apiOnline && config?.hours ? config.hours : site.hours
  const hoursRows = useMemo(() => {
    if (!hours) return null
    const loc = typeof document !== 'undefined' && document.documentElement.lang === 'ta' ? 'ta-IN' : 'en-IN'
    const rows = []
    for (let w = 0; w < 7; w += 1) {
      const day = hours[String(w)]
      if (!day) continue
      const name = new Intl.DateTimeFormat(loc, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 7 + w))) /* 2024-01-07 = Sunday */
      const closed = day.closed || !Array.isArray(day.windows) || day.windows.length === 0
      rows.push({ name, label: closed ? t.beyond.visit.closedDay : day.windows.map((win) => `${win.open}–${win.close}`).join(' · ') })
    }
    return rows.length ? rows : null
  }, [hours, t])

  /* open-now pill (IST) — only when hours are set */
  const openNow = useMemo(() => {
    if (!hours) return null
    const now = istNow()
    const day = hours[String(now.getUTCDay())]
    if (!day || day.closed || !Array.isArray(day.windows)) return false
    const minutes = now.getUTCHours() * 60 + now.getUTCMinutes()
    return day.windows.some((win) => {
      const [oh, om] = win.open.split(':').map(Number)
      const [ch, cm] = win.close.split(':').map(Number)
      return minutes >= oh * 60 + om && minutes < ch * 60 + cm
    })
  }, [hours])

  const socialEntries = useMemo(() => {
    if (apiOnline && config?.social) {
      return Object.entries(config.social).filter(([, url]) => typeof url === 'string' && url.trim())
    }
    return (site.social ?? []).map((s) => [s.id, s.url])
  }, [apiOnline, config])

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-3xl border border-brass/25 bg-night/35 p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="text-eyebrow text-sand/70">{t.beyond.visit.areaLabel}</p>
          {openNow !== null && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold tracking-[0.16em] uppercase ${
                openNow ? 'border-leaf/50 bg-leaf/15 text-[#9cc98a]' : 'border-brass/35 bg-night/50 text-sand/75'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${openNow ? 'bg-leaf' : 'bg-brass'}`} aria-hidden="true" />
              {openNow ? t.beyond.visit.openNow : t.beyond.visit.closedNow}
            </span>
          )}
        </div>
        <p className="font-brand mt-3 text-2xl text-jasmine">{L(site.area)}</p>
        <p className="mt-1 text-sm text-sand/80" lang="ta">
          {site.name.ta}
        </p>
        {contact.address ? (
          <p className="mt-4 text-sm leading-relaxed text-sand">{contact.address}</p>
        ) : (
          <p className="mt-4 flex items-start gap-2.5 text-sm leading-relaxed text-sand">
            <Clock3 size={15} className="mt-0.5 shrink-0 text-brass" aria-hidden="true" />
            {waNumber?t.beyond.visit.timings:'170, Kannanenthal Main Road, Anbu Nagar, Iyer Bungalow'}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a
            href={dirUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-base btn-primary flex-1 text-sm"
          >
            <MapPin size={15} aria-hidden="true" />
            {t.beyond.visit.directions}
          </a>
          {waNumber && <a
            href={whatsappLink(whatsappDefaultMessage(t), waNumber)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-base btn-outline flex-1 text-sm text-jasmine"
          >
            <WhatsAppGlyph size={15} />
            {t.common.whatsapp}
          </a>}
        </div>
        {telHref && (
          <a href={telHref} className="btn-base btn-outline mt-3 w-full text-sm text-jasmine">
            <Phone size={15} aria-hidden="true" />
            {t.beyond.visit.call}
          </a>
        )}
        {hoursRows && (
          <ul className="mt-6 space-y-2 border-t border-brass/15 pt-5 text-sm text-sand">
            {hoursRows.map((row) => (
              <li key={row.name} className="flex justify-between gap-4">
                <span>{row.name}</span>
                <span className="text-jasmine/90">{row.label}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {(telHref || socialEntries.length > 0) && (
        <div className="rounded-3xl border border-brass/25 bg-night/35 p-6 sm:p-7">
          <p className="flex items-center gap-2 text-eyebrow text-sand/70">
            <CalendarCheck size={13} className="text-brass" aria-hidden="true" />
            {t.footer.reach}
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            {telHref && (
              <a href={telHref} className="btn-base btn-outline flex-1 text-sm text-jasmine">
                <Phone size={15} aria-hidden="true" />
                {t.beyond.visit.call}
              </a>
            )}
          </div>
          {socialEntries.length > 0 && (
            <div className="mt-6 border-t border-brass/15 pt-5">
              <p className="text-eyebrow text-sand/70">{t.beyond.social.follow}</p>
              <ul className="mt-3 flex flex-wrap gap-2.5">
                {socialEntries.map(([id, url]) => (
                  <li key={id}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="chip !min-h-9 text-xs text-sand/90 hover:border-turmeric hover:text-jasmine"
                    >
                      {id}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
