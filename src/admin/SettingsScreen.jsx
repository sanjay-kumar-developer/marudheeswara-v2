/**
 * SettingsScreen.jsx — opening hours (per weekday, up to two service
 * windows), booking parameters, the online-bookings switch, contact and
 * social links. Client-side checks mirror the server's zod ranges; the
 * server's 400 issues are rendered as a summary. Saving applies the saved
 * settings back into the form so the UI always reflects the source of truth.
 */
import { useMemo, useState } from 'react'
import { Save, Settings as SettingsIcon } from 'lucide-react'
import { apiGet, apiPut, issueLines } from './api.js'
import { useAsyncData } from './hooks.js'
import { useToast } from './useToast.js'
import { ErrorState, SkeletonRows, Spinner, Switch } from './ui.jsx'
import { minutesOf, weekdayName } from './time.js'

const WEEKDAY_ORDER = ['1', '2', '3', '4', '5', '6', '0'] // Monday-first for staff

const NUMERIC_FIELDS = [
  { key: 'slotInterval', label: 'Slot interval (min)', min: 5, max: 120, hint: 'How often a new seating can start' },
  { key: 'diningDuration', label: 'Dining duration (min)', min: 30, max: 240, hint: 'How long a table is held' },
  { key: 'lastSeatingBuffer', label: 'Last seating buffer (min)', min: 0, max: 120, hint: 'Kept free before close' },
  { key: 'maxPartySize', label: 'Max party size', min: 1, max: 20, hint: 'Largest group bookable online' },
  { key: 'bookingWindowDays', label: 'Booking window (days)', min: 1, max: 60, hint: 'How far ahead guests can book' },
]

const CONTACT_FIELDS = [
  { key: 'whatsapp', label: 'WhatsApp number', placeholder: 'e.g. 98765 43210' },
  { key: 'phone', label: 'Phone', placeholder: 'e.g. 0452 123 456' },
  { key: 'address', label: 'Address', placeholder: 'Street, area, city' },
  { key: 'directions', label: 'Directions link', placeholder: 'https://maps.google.com/…' },
]

const SOCIAL_FIELDS = [
  { key: 'instagram', label: 'Instagram URL' },
  { key: 'facebook', label: 'Facebook URL' },
  { key: 'youtube', label: 'YouTube URL' },
  { key: 'x', label: 'X (Twitter) URL' },
  { key: 'maps', label: 'Google Maps URL' },
]

/** Deep, JSON-safe clone of the settings we edit. */
function cloneSettings(settings) {
  return JSON.parse(
    JSON.stringify({
      hours: settings.hours,
      slotInterval: settings.slotInterval,
      diningDuration: settings.diningDuration,
      lastSeatingBuffer: settings.lastSeatingBuffer,
      maxPartySize: settings.maxPartySize,
      bookingWindowDays: settings.bookingWindowDays,
      bookingsOpen: settings.bookingsOpen,
      contact: settings.contact,
      social: settings.social,
    })
  )
}

function DayEditor({ dayKey, day, onChange }) {
  const closed = day.closed
  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-ink">{weekdayName(Number(dayKey))}</p>
        <div className="flex items-center gap-2">
          <span className={`text-[11px] font-bold uppercase ${closed ? 'text-kumkum' : 'text-leaf'}`}>
            {closed ? 'Closed' : 'Open'}
          </span>
          <Switch
            checked={!closed}
            onChange={(open) => onChange(dayKey, { closed: !open })}
            label={`${closed ? 'Open' : 'Close'} ${weekdayName(Number(dayKey))}`}
          />
        </div>
      </div>

      {closed ? (
        <p className="text-xs text-mute">No service windows — the kitchen is closed all day.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {day.windows.map((window, index) => (
            <div key={index} className="flex items-center gap-2">
              <label className="sr-only" htmlFor={`hours-${dayKey}-${index}-open`}>
                {weekdayName(Number(dayKey))} window {index + 1} opening time
              </label>
              <input
                id={`hours-${dayKey}-${index}-open`}
                type="time"
                className="input flex-1"
                value={window.open}
                aria-label={`${weekdayName(Number(dayKey))} window ${index + 1} opens`}
                onChange={(event) => onChange(dayKey, {}, index, { open: event.target.value })}
              />
              <span aria-hidden="true" className="text-xs font-bold text-mute">
                →
              </span>
              <label className="sr-only" htmlFor={`hours-${dayKey}-${index}-close`}>
                {weekdayName(Number(dayKey))} window {index + 1} closing time
              </label>
              <input
                id={`hours-${dayKey}-${index}-close`}
                type="time"
                className="input flex-1"
                value={window.close}
                aria-label={`${weekdayName(Number(dayKey))} window ${index + 1} closes`}
                onChange={(event) => onChange(dayKey, {}, index, { close: event.target.value })}
              />
              {day.windows.length > 1 ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  aria-label={`Remove window ${index + 1} from ${weekdayName(Number(dayKey))}`}
                  onClick={() => onChange(dayKey, {}, index, null)}
                >
                  ✕
                </button>
              ) : null}
            </div>
          ))}
          {day.windows.length < 2 ? (
            <button
              type="button"
              className="btn btn-outline btn-sm self-start"
              onClick={() => onChange(dayKey, {}, day.windows.length, { open: '12:00', close: '14:30' })}
            >
              + Add window
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}

function SettingsForm({ initial, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState(() => cloneSettings(initial))
  const [issues, setIssues] = useState([])
  const [busy, setBusy] = useState(false)

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(cloneSettings(initial)), [form, initial])

  const changeField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))

  const changeHoursDay = (dayKey, patch, windowIndex, windowPatch) => {
    setForm((prev) => {
      const day = prev.hours[dayKey]
      let windows = day.windows
      if (windowIndex !== undefined) {
        if (windowPatch === null) {
          windows = windows.filter((_, index) => index !== windowIndex)
        } else if (windowIndex >= windows.length) {
          windows = [...windows, windowPatch]
        } else {
          windows = windows.map((window, index) => (index === windowIndex ? { ...window, ...windowPatch } : window))
        }
      }
      return { ...prev, hours: { ...prev.hours, [dayKey]: { ...day, ...patch, windows } } }
    })
  }

  const validate = () => {
    const problems = []
    for (const dayKey of WEEKDAY_ORDER) {
      const day = form.hours[dayKey]
      const name = weekdayName(Number(dayKey))
      if (!day.closed && day.windows.length === 0) {
        problems.push(`${name}: add at least one service window or mark the day closed.`)
      }
      for (const [index, window] of day.windows.entries()) {
        if (minutesOf(window.close) <= minutesOf(window.open)) {
          problems.push(`${name} window ${index + 1}: close must be after open.`)
        }
      }
    }
    for (const field of NUMERIC_FIELDS) {
      const value = Number(form[field.key])
      if (!Number.isInteger(value) || value < field.min || value > field.max) {
        problems.push(`${field.label} must be a whole number between ${field.min} and ${field.max}.`)
      }
    }
    setIssues(problems)
    return problems.length === 0
  }

  const save = async (event) => {
    event.preventDefault()
    if (busy) return
    if (!validate()) {
      toast.error('Check the settings', 'Some values need fixing before saving.')
      return
    }
    setBusy(true)
    setIssues([])
    try {
      const saved = await apiPut('/api/admin/settings', {
        settings: {
          hours: form.hours,
          slotInterval: Number(form.slotInterval),
          diningDuration: Number(form.diningDuration),
          lastSeatingBuffer: Number(form.lastSeatingBuffer),
          maxPartySize: Number(form.maxPartySize),
          bookingWindowDays: Number(form.bookingWindowDays),
          bookingsOpen: form.bookingsOpen,
          contact: form.contact,
          social: form.social,
        },
      })
      setForm(cloneSettings(saved))
      toast.success('Settings saved', 'The website and booking engine use these now.')
      onSaved?.(saved)
    } catch (error) {
      const lines = issueLines(error)
      if (lines.length > 0) {
        setIssues(lines)
        toast.error('Could not save the settings', 'Some values were rejected — see the summary.')
      } else {
        setIssues([error.message])
        toast.error('Could not save the settings', error.message)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={save} noValidate>
      {issues.length > 0 ? (
        <div role="alert" className="card border-kumkum/40 bg-kumkum/5 p-4">
          <p className="text-sm font-bold text-kumkum">Please fix these before saving</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-kumkum">
            {issues.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* online bookings switch */}
      <div className="card flex flex-wrap items-center justify-between gap-3 px-4 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">Accept online bookings</p>
          <p className="text-xs text-mute">
            When off, the website tells guests bookings are closed and the public API rejects requests.
          </p>
        </div>
        <Switch
          checked={form.bookingsOpen}
          onChange={(value) => setForm((prev) => ({ ...prev, bookingsOpen: value }))}
          label="Accept online bookings"
        />
      </div>

      {/* opening hours */}
      <div>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Opening hours</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {WEEKDAY_ORDER.map((dayKey) => (
            <DayEditor key={dayKey} dayKey={dayKey} day={form.hours[dayKey]} onChange={changeHoursDay} />
          ))}
        </div>
      </div>

      {/* booking parameters */}
      <div>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Booking rules</h2>
        <div className="card grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
          {NUMERIC_FIELDS.map((field) => (
            <div key={field.key}>
              <label className="label" htmlFor={`setting-${field.key}`}>
                {field.label}
              </label>
              <input
                id={`setting-${field.key}`}
                type="number"
                inputMode="numeric"
                min={field.min}
                max={field.max}
                className="input"
                value={form[field.key]}
                onChange={changeField(field.key)}
                aria-describedby={`hint-${field.key}`}
              />
              <p id={`hint-${field.key}`} className="mt-1 text-[11px] text-mute">
                {field.hint}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* contact + social */}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Contact</h2>
          <div className="card flex flex-col gap-3 p-4">
            {CONTACT_FIELDS.map((field) => (
              <div key={field.key}>
                <label className="label" htmlFor={`contact-${field.key}`}>
                  {field.label}
                </label>
                <input
                  id={`contact-${field.key}`}
                  type={field.key === 'directions' ? 'url' : 'text'}
                  className="input"
                  placeholder={field.placeholder}
                  value={form.contact[field.key] ?? ''}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, contact: { ...prev.contact, [field.key]: event.target.value } }))
                  }
                />
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Social links</h2>
          <div className="card flex flex-col gap-3 p-4">
            {SOCIAL_FIELDS.map((field) => (
              <div key={field.key}>
                <label className="label" htmlFor={`social-${field.key}`}>
                  {field.label}
                </label>
                <input
                  id={`social-${field.key}`}
                  type="url"
                  className="input"
                  placeholder="https://… (empty = hidden)"
                  value={form.social[field.key] ?? ''}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, social: { ...prev.social, [field.key]: event.target.value } }))
                  }
                />
              </div>
            ))}
            <p className="text-[11px] text-mute">Leave a link empty and it stays hidden on the website.</p>
          </div>
        </div>
      </div>

      {/* save bar */}
      <div className="sticky bottom-16 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand/70 bg-white/90 px-4 py-3 shadow-[0_4px_20px_rgba(20,12,8,0.08)] backdrop-blur md:bottom-4">
        <p className="text-xs font-semibold text-mute">
          {busy ? 'Saving…' : dirty ? 'You have unsaved changes' : 'All changes saved'}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setForm(cloneSettings(initial))}
            disabled={busy || !dirty}
          >
            Reset
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !dirty}>
            {busy ? <Spinner size={13} /> : <Save size={13} aria-hidden="true" />} Save settings
          </button>
        </div>
      </div>
    </form>
  )
}

export function SettingsScreen() {
  const settings = useAsyncData(() => apiGet('/api/admin/settings'), [])

  return (
    <section aria-labelledby="settings-heading">
      <div className="mb-4">
        <h1 id="settings-heading" className="font-display text-2xl font-semibold text-maroon">
          Settings
        </h1>
        <p className="mt-0.5 text-xs text-mute">Hours, booking rules and how guests reach you.</p>
      </div>

      {settings.loading && !settings.data ? (
        <div className="card p-4" aria-label="Loading settings">
          <SkeletonRows rows={9} />
        </div>
      ) : settings.error ? (
        <ErrorState error={settings.error} onRetry={settings.reload} title="Could not load settings" />
      ) : !settings.data ? (
        <div className="card p-4 text-sm text-mute">
          <span className="inline-flex items-center gap-2">
            <SettingsIcon size={14} aria-hidden="true" /> No settings returned.
          </span>
        </div>
      ) : (
        <SettingsForm initial={settings.data} onSaved={(saved) => settings.setData(saved)} />
      )}
    </section>
  )
}
