/**
 * ReservationDrawer.jsx — create / edit a reservation in a bottom/right
 * drawer. Manual bookings bypass the public booking window, but the time
 * must still fit a service window (the server enforces both). Live slot
 * chips come from /api/public/availability for the picked date + party.
 *
 * The parent mounts this component only while the drawer is wanted, so the
 * form state is initialised from props (no prefill effects).
 */
import { useMemo, useState } from 'react'
import { CalendarPlus, RefreshCw } from 'lucide-react'
import { apiGet, apiPatch, apiPost, issueLines } from './api.js'
import { isValidIndianMobile, normalizePhoneInput } from './display.js'
import { useAsyncData } from './hooks.js'
import { useToast } from './useToast.js'
import { Drawer, Spinner } from './ui.jsx'
import { BOOT_TODAY, addDays, isValidDateStr } from './time.js'

function FieldError({ id, message }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1 text-xs font-semibold text-kumkum">
      {message}
    </p>
  )
}

export function ReservationDrawer({ mode, row, config, onClose, onDone }) {
  const toast = useToast()
  const isEdit = mode === 'edit'
  const maxParty = config?.maxPartySize ?? 12

  const [name, setName] = useState(() => row?.name ?? '')
  const [phone, setPhone] = useState(() => row?.phone ?? '')
  const [guests, setGuests] = useState(() => String(row?.guests ?? 2))
  const [date, setDate] = useState(() => row?.date ?? addDays(BOOT_TODAY, 1))
  const [time, setTime] = useState(() => row?.time ?? '')
  const [notes, setNotes] = useState(() => row?.notes ?? '')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const guestsValid = /^\d+$/.test(guests) && Number(guests) >= 1 && Number(guests) <= maxParty
  const dateValid = isValidDateStr(date)
  const availabilityKey = dateValid && guestsValid ? `${date}|${guests}` : ''

  const availability = useAsyncData(
    () => (availabilityKey === '' ? Promise.resolve(null) : apiGet(`/api/public/availability?date=${date}&guests=${guests}`)),
    [availabilityKey]
  )

  const slots = useMemo(() => availability.data?.slots ?? [], [availability.data])

  const validate = () => {
    const errors = {}
    if (name.trim().length < 2) errors.name = 'Enter the guest name (at least 2 characters).'
    if (!isValidIndianMobile(phone)) errors.phone = 'Enter a valid Indian mobile number.'
    if (!guestsValid) errors.guests = `Guests must be between 1 and ${maxParty}.`
    if (!dateValid) errors.date = 'Pick a date.'
    if (!/^[0-2]\d:[0-5]\d$/.test(time)) errors.time = 'Pick a time.'
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    if (!validate()) {
      toast.error('Check the form', 'Some fields need attention before saving.')
      return
    }
    setBusy(true)
    setFormError('')
    const payload = {
      name: name.trim(),
      phone: normalizePhoneInput(phone),
      guests: Number(guests),
      date,
      time,
      notes: notes.trim(),
    }
    try {
      if (isEdit) {
        const updated = await apiPatch(`/api/admin/reservations/${row.id}`, payload)
        toast.success('Reservation updated', `${updated.ref} · ${updated.date} ${updated.time}`)
      } else {
        const created = await apiPost('/api/admin/reservations', payload)
        toast.success(`Reservation ${created.ref} created`, `${created.name} · ${created.date} ${created.time}`)
      }
      onDone()
      onClose()
    } catch (error) {
      const issues = issueLines(error)
      if (error.status === 400 && issues.length > 0) {
        const nextErrors = {}
        for (const line of issues) {
          const [path, ...rest] = line.split(': ')
          const message = rest.join(': ') || line
          if (['name', 'phone', 'guests', 'date', 'time', 'notes'].includes(path)) nextErrors[path] = message
          else setFormError(line)
        }
        setFieldErrors((prev) => ({ ...prev, ...nextErrors }))
        toast.error('Could not save', 'Some fields need attention.')
      } else {
        setFormError(error.message)
        toast.error('Could not save the reservation', error.message)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title={isEdit ? `Edit ${row?.ref ?? 'reservation'}` : 'New reservation'}
      footer={
        <>
          <button type="button" className="btn btn-outline flex-1 sm:flex-none" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button type="submit" form="reservation-form" className="btn btn-primary flex-1 sm:flex-none" disabled={busy}>
            {busy ? <Spinner /> : <CalendarPlus size={15} aria-hidden="true" />}
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create reservation'}
          </button>
        </>
      }
    >
      <form id="reservation-form" className="flex flex-col gap-4" onSubmit={submit} noValidate>
        {formError ? (
          <p
            role="alert"
            className="rounded-lg border border-kumkum/40 bg-kumkum/10 px-3 py-2 text-sm font-semibold text-kumkum"
          >
            {formError}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="res-date">
              Date
            </label>
            <input
              id="res-date"
              type="date"
              className="input"
              value={date}
              aria-invalid={fieldErrors.date ? 'true' : 'false'}
              aria-describedby={fieldErrors.date ? 'res-date-error' : undefined}
              onChange={(event) => setDate(event.target.value)}
            />
            <FieldError id="res-date-error" message={fieldErrors.date} />
          </div>
          <div>
            <label className="label" htmlFor="res-guests">
              Guests (max {maxParty})
            </label>
            <input
              id="res-guests"
              type="number"
              inputMode="numeric"
              min={1}
              max={maxParty}
              className="input"
              value={guests}
              aria-invalid={fieldErrors.guests ? 'true' : 'false'}
              aria-describedby={fieldErrors.guests ? 'res-guests-error' : undefined}
              onChange={(event) => setGuests(event.target.value)}
            />
            <FieldError id="res-guests-error" message={fieldErrors.guests} />
          </div>
        </div>

        {/* live availability chips */}
        <div>
          <p className="label">Live availability for this date</p>
          {availabilityKey === '' ? (
            <p className="text-xs text-mute">Pick a valid date and party size to see open slots.</p>
          ) : availability.loading && !availability.data ? (
            <p className="flex items-center gap-2 text-xs text-mute">
              <Spinner size={13} /> Checking availability…
            </p>
          ) : availability.error ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-kumkum/30 bg-kumkum/5 px-3 py-2">
              <p className="text-xs text-kumkum">Could not load slots.</p>
              <button type="button" className="btn btn-outline btn-sm" onClick={availability.reload}>
                <RefreshCw size={13} aria-hidden="true" /> Retry
              </button>
            </div>
          ) : slots.length === 0 ? (
            <p className="text-xs text-mute">
              No bookable online slots for this date (closed, past, or outside the booking window). You can
              still set a custom time that fits a service window below.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Available slots">
              {slots.map((slot) => (
                <button
                  key={slot.time}
                  type="button"
                  className="chip num"
                  aria-pressed={slot.time === time}
                  disabled={!slot.available}
                  title={slot.available ? `Book ${slot.time}` : 'Fully booked'}
                  onClick={() => setTime(slot.time)}
                >
                  {slot.time}
                  {slot.available ? null : <span className="sr-only">(fully booked)</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="label" htmlFor="res-time">
            Time
          </label>
          <input
            id="res-time"
            type="time"
            className="input"
            value={time}
            aria-invalid={fieldErrors.time ? 'true' : 'false'}
            aria-describedby={fieldErrors.time ? 'res-time-error' : undefined}
            onChange={(event) => setTime(event.target.value)}
          />
          <FieldError id="res-time-error" message={fieldErrors.time} />
          <p className="mt-1 text-[11px] text-mute">
            Times must fit inside a service window (the whole meal, not just the seating).
          </p>
        </div>

        <div>
          <label className="label" htmlFor="res-name">
            Guest name
          </label>
          <input
            id="res-name"
            type="text"
            className="input"
            placeholder="e.g. Ravi"
            value={name}
            autoComplete="off"
            aria-invalid={fieldErrors.name ? 'true' : 'false'}
            aria-describedby={fieldErrors.name ? 'res-name-error' : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          <FieldError id="res-name-error" message={fieldErrors.name} />
        </div>

        <div>
          <label className="label" htmlFor="res-phone">
            Phone
          </label>
          <input
            id="res-phone"
            type="tel"
            inputMode="numeric"
            className="input"
            placeholder="10-digit mobile number"
            value={phone}
            autoComplete="off"
            aria-invalid={fieldErrors.phone ? 'true' : 'false'}
            aria-describedby={fieldErrors.phone ? 'res-phone-error' : undefined}
            onChange={(event) => setPhone(event.target.value)}
          />
          <FieldError id="res-phone-error" message={fieldErrors.phone} />
        </div>

        <div>
          <label className="label" htmlFor="res-notes">
            Notes (optional)
          </label>
          <textarea
            id="res-notes"
            className="input min-h-20 py-2"
            rows={3}
            placeholder="Allergies, occasion, seating preference…"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
      </form>
    </Drawer>
  )
}
