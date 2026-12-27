/**
 * TablesScreen.jsx — the floor at a glance.
 *
 * Top: per-day allocation grid (tables × slot times from the day's service
 * windows via /api/public/config) showing who sits where, coloured by
 * status, with a free-seats footer row.
 * Below: table management — add, rename/resize, deactivate, delete.
 */
import { useMemo, useState } from 'react'
import { Armchair, CalendarDays, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { apiDelete, apiGet, apiPatch, apiPost, queryString } from './api.js'
import { OCCUPYING_STATUSES } from './display.js'
import { useAsyncData } from './hooks.js'
import { useToast } from './useToast.js'
import { ConfirmDialog, EmptyState, ErrorState, Modal, SkeletonRows, Spinner, Switch } from './ui.jsx'
import { BOOT_TODAY, daySlotTimes, minutesOf, timesOverlap } from './time.js'

/* ---------- allocation grid ------------------------------------------------ */

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-mute">
      <span className="flex items-center gap-1">
        <span className="inline-block h-2.5 w-2.5 rounded-sm bg-turmeric/60" aria-hidden="true" /> Pending
      </span>
      <span className="flex items-center gap-1">
        <span className="inline-block h-2.5 w-2.5 rounded-sm bg-leaf/50" aria-hidden="true" /> Confirmed
      </span>
      <span className="flex items-center gap-1">
        <span className="inline-block h-2.5 w-2.5 rounded-sm bg-turmeric" aria-hidden="true" /> Seated
      </span>
      <span className="flex items-center gap-1">
        <span className="inline-block h-2.5 w-2.5 rounded-full border border-sand" aria-hidden="true" /> Free
      </span>
    </div>
  )
}

function AllocationGrid({ date, config, tables, reservations }) {
  const slots = useMemo(
    () => (config ? daySlotTimes(config, date) : []),
    [config, date]
  )

  if (slots.length === 0) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="Closed on this date"
        hint="No service windows are configured for this weekday — see Settings to change hours."
      />
    )
  }

  const duration = config.diningDuration
  const occupying = reservations.filter((row) => OCCUPYING_STATUSES.includes(row.status))

  const occupantAt = (tableId, slotTime) =>
    occupying.find(
      (row) => row.tableIds.includes(tableId) && timesOverlap(minutesOf(row.time), minutesOf(slotTime), duration)
    )

  const freeSeatsAt = (slotTime) => {
    let free = 0
    for (const table of tables) {
      if (!table.active) continue
      if (!occupantAt(table.id, slotTime)) free += table.capacity
    }
    return free
  }

  return (
    <div className="overflow-x-auto">
      <table className="grid-table min-w-full" aria-label={`Floor allocation for ${date}`}>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 bg-jasmine">
              Table
            </th>
            {slots.map((slot) => (
              <th key={slot} scope="col" className="num text-center">
                {slot}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tables.map((table) => (
            <tr key={table.id} className={table.active ? '' : 'opacity-50'}>
              <th scope="row" className="sticky left-0 bg-jasmine whitespace-nowrap">
                <span className="font-semibold text-ink">{table.label}</span>{' '}
                <span className="font-normal text-mute">· {table.capacity}</span>
                {table.active ? null : (
                  <span className="block text-[10px] font-bold text-kumkum uppercase">inactive</span>
                )}
              </th>
              {slots.map((slot) => {
                const guest = occupantAt(table.id, slot)
                return (
                  <td key={slot} className="alloc-cell">
                    {guest ? (
                      <span
                        className={`alloc-${guest.status} inline-block w-full max-w-24 truncate px-1.5 py-1`}
                        title={`${guest.name} · ${guest.guests} guests · ${guest.time} · ${guest.status}`}
                      >
                        {guest.name.split(' ')[0]}
                      </span>
                    ) : (
                      <span className="alloc-free" title="Free">
                        ·
                      </span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
          <tr>
            <th scope="row" className="sticky left-0 bg-jasmine text-[11px] text-mute">
              Free seats
            </th>
            {slots.map((slot) => (
              <td key={slot} className="alloc-cell num font-bold text-leaf">
                {freeSeatsAt(slot)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

/* ---------- table add / edit dialog ---------------------------------------- */

function TableDialog({ initial, onClose, onSaved }) {
  const toast = useToast()
  const isEdit = Boolean(initial?.id)
  const [label, setLabel] = useState(() => initial?.label ?? '')
  const [capacity, setCapacity] = useState(() => String(initial?.capacity ?? 4))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    const seats = Number(capacity)
    if (label.trim() === '' || !/^\d+$/.test(capacity) || seats < 1 || seats > 20) {
      setError('Enter a label and a capacity between 1 and 20.')
      return
    }
    setBusy(true)
    try {
      const saved = isEdit
        ? await apiPatch(`/api/admin/tables/${initial.id}`, { label: label.trim(), capacity: seats })
        : await apiPost('/api/admin/tables', { label: label.trim(), capacity: seats })
      toast.success(isEdit ? `Table ${saved.label} updated` : `Table ${saved.label} added`)
      onSaved()
      onClose()
    } catch (apiError) {
      setError(apiError.message)
      toast.error('Could not save the table', apiError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      title={isEdit ? `Edit table ${initial.label}` : 'Add a table'}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button type="submit" form="table-form" className="btn btn-primary" disabled={busy}>
            {busy ? <Spinner /> : null}
            {isEdit ? 'Save table' : 'Add table'}
          </button>
        </>
      }
    >
      <form id="table-form" className="flex flex-col gap-3" onSubmit={submit} noValidate>
        {error ? (
          <p role="alert" className="rounded-lg border border-kumkum/40 bg-kumkum/10 px-3 py-2 text-xs font-semibold text-kumkum">
            {error}
          </p>
        ) : null}
        <div>
          <label className="label" htmlFor="table-label">
            Label
          </label>
          <input
            id="table-label"
            type="text"
            className="input"
            placeholder="e.g. T11"
            value={label}
            maxLength={40}
            onChange={(event) => setLabel(event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="table-capacity">
            Seats (1–20)
          </label>
          <input
            id="table-capacity"
            type="number"
            inputMode="numeric"
            min={1}
            max={20}
            className="input"
            value={capacity}
            onChange={(event) => setCapacity(event.target.value)}
          />
        </div>
      </form>
    </Modal>
  )
}

/* ---------- screen ----------------------------------------------------------- */

export function TablesScreen() {
  const toast = useToast()
  const [date, setDate] = useState(BOOT_TODAY)

  const config = useAsyncData(() => apiGet('/api/public/config'), [])
  const tables = useAsyncData(() => apiGet('/api/admin/tables'), [])
  const dayList = useAsyncData(
    () => apiGet(`/api/admin/reservations${queryString({ from: date, to: date, limit: 200 })}`),
    [date]
  )

  const [editing, setEditing] = useState(null) // table | null
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(null) // table | null
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [toggleBusy, setToggleBusy] = useState(() => new Set())

  const reloadAll = () => {
    config.reload()
    tables.reload()
    dayList.reload()
  }

  const toggleActive = async (table) => {
    if (toggleBusy.has(table.id)) return
    const next = !table.active
    setToggleBusy((prev) => new Set(prev).add(table.id))
    tables.setData((prev) => prev.map((row) => (row.id === table.id ? { ...row, active: next } : row)))
    try {
      await apiPatch(`/api/admin/tables/${table.id}`, { active: next })
      toast.success(`Table ${table.label} ${next ? 'activated' : 'deactivated'}`)
    } catch (error) {
      tables.setData((prev) => prev.map((row) => (row.id === table.id ? { ...row, active: table.active } : row)))
      toast.error('Could not change the table', error.message)
    } finally {
      setToggleBusy((prev) => {
        const nextSet = new Set(prev)
        nextSet.delete(table.id)
        return nextSet
      })
    }
  }

  const confirmDelete = async () => {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    try {
      await apiDelete(`/api/admin/tables/${deleting.id}`)
      toast.success(`Table ${deleting.label} deleted`)
      setDeleting(null)
      tables.reload()
      dayList.reload()
    } catch (error) {
      toast.error('Could not delete the table', error.message)
      setDeleting(null)
    } finally {
      setDeleteBusy(false)
    }
  }

  const reservations = dayList.data?.rows ?? []

  return (
    <section aria-labelledby="tables-heading">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="tables-heading" className="font-display text-2xl font-semibold text-maroon">
            Tables &amp; capacity
          </h1>
          <p className="mt-0.5 text-xs text-mute">Who sits where, and the floor plan itself.</p>
        </div>
        <div className="flex items-center gap-2">
          <div>
            <label className="sr-only" htmlFor="alloc-date">
              Allocation date
            </label>
            <input
              id="alloc-date"
              type="date"
              className="input"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={reloadAll}>
            <RefreshCw size={13} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      {/* allocation grid */}
      <div className="card mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand/60 px-4 py-3">
          <h2 className="font-display text-lg font-semibold text-ink">Floor allocation</h2>
          <Legend />
        </div>
        {config.loading || (dayList.loading && !dayList.data) ? (
          <div className="p-4" aria-label="Loading allocation">
            <SkeletonRows rows={8} />
          </div>
        ) : config.error ? (
          <ErrorState error={config.error} onRetry={reloadAll} />
        ) : dayList.error ? (
          <ErrorState error={dayList.error} onRetry={dayList.reload} />
        ) : (
          <AllocationGrid date={date} config={config.data} tables={tables.data ?? []} reservations={reservations} />
        )}
      </div>

      {/* table management */}
      <div className="card">
        <div className="flex items-center justify-between gap-3 border-b border-sand/60 px-4 py-3">
          <h2 className="font-display text-lg font-semibold text-ink">All tables</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>
            <Plus size={13} aria-hidden="true" /> Add table
          </button>
        </div>
        {tables.loading && !tables.data ? (
          <div className="p-4" aria-label="Loading tables">
            <SkeletonRows rows={6} />
          </div>
        ) : tables.error ? (
          <ErrorState error={tables.error} onRetry={tables.reload} />
        ) : (tables.data ?? []).length === 0 ? (
          <EmptyState
            icon={Armchair}
            title="No tables yet"
            hint="Add the dining tables so reservations can be allocated automatically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="grid-table">
              <thead>
                <tr>
                  <th scope="col">Label</th>
                  <th scope="col">Seats</th>
                  <th scope="col">Active</th>
                  <th scope="col" className="text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {(tables.data ?? []).map((table) => (
                  <tr key={table.id} className="hover:bg-sand/10">
                    <td>
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                        <Armchair size={14} aria-hidden="true" className="text-mute" />
                        {table.label}
                      </span>
                    </td>
                    <td className="num text-sm">{table.capacity}</td>
                    <td>
                      <Switch
                        checked={table.active}
                        onChange={() => toggleActive(table)}
                        label={`${table.active ? 'Deactivate' : 'Activate'} table ${table.label}`}
                        disabled={toggleBusy.has(table.id)}
                      />
                    </td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setEditing(table)}
                          aria-label={`Edit table ${table.label}`}
                        >
                          <Pencil size={12} aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setDeleting(table)}
                          aria-label={`Delete table ${table.label}`}
                        >
                          <Trash2 size={12} aria-hidden="true" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {adding ? (
        <TableDialog key="add" onClose={() => setAdding(false)} onSaved={reloadAll} />
      ) : null}
      {editing ? (
        <TableDialog key={`edit-${editing.id}`} initial={editing} onClose={() => setEditing(null)} onSaved={reloadAll} />
      ) : null}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete table ${deleting?.label ?? ''}?`}
        message="This cannot be undone. Tables with upcoming reservations cannot be deleted — deactivate them instead."
        confirmLabel="Delete table"
        tone="danger"
        busy={deleteBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </section>
  )
}
