/**
 * AssignTablesDialog.jsx — pick which tables hold a reservation. Tables that
 * are inactive or already taken at that seating time (by another occupying
 * reservation, same overlap maths as the server) are disabled with a hint.
 * Saving PATCHes { tableIds } — the server re-validates capacity + overlap.
 */
import { useMemo, useState } from 'react'
import { Armchair, Check } from 'lucide-react'
import { apiGet, apiPatch, queryString } from './api.js'
import { OCCUPYING_STATUSES, guestsWord } from './display.js'
import { useAsyncData } from './hooks.js'
import { useToast } from './useToast.js'
import { ErrorState, Modal, SkeletonRows, Spinner } from './ui.jsx'
import { minutesOf, timesOverlap } from './time.js'

export function AssignTablesDialog({ row, config, onClose, onSaved }) {
  const toast = useToast()
  const duration = config?.diningDuration ?? 90

  const [selected, setSelected] = useState(() => new Set(row.tableIds ?? []))
  const [busy, setBusy] = useState(false)
  const [conflict, setConflict] = useState('')

  const tables = useAsyncData(() => apiGet('/api/admin/tables'), [row.id])
  const dayList = useAsyncData(
    () => apiGet(`/api/admin/reservations${queryString({ from: row.date, to: row.date, limit: 200 })}`),
    [row.id, row.date]
  )

  /** Other occupying reservations that clash with this seating time. */
  const busyTables = useMemo(() => {
    const map = new Map()
    for (const other of dayList.data?.rows ?? []) {
      if (other.id === row.id || !OCCUPYING_STATUSES.includes(other.status)) continue
      if (!timesOverlap(minutesOf(other.time), minutesOf(row.time), duration)) continue
      for (const tableId of other.tableIds) map.set(tableId, other)
    }
    return map
  }, [dayList.data, row, duration])

  const tablesById = useMemo(
    () => new Map((tables.data ?? []).map((table) => [table.id, table])),
    [tables.data]
  )

  const capacity = useMemo(() => {
    let sum = 0
    for (const id of selected) sum += tablesById.get(id)?.capacity ?? 0
    return sum
  }, [selected, tablesById])

  const loading = tables.loading || dayList.loading

  const toggle = (table) => () => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(table.id)) next.delete(table.id)
      else next.add(table.id)
      return next
    })
  }

  const save = async () => {
    if (busy || selected.size === 0) return
    setBusy(true)
    setConflict('')
    try {
      const updated = await apiPatch(`/api/admin/reservations/${row.id}`, { tableIds: [...selected] })
      toast.success('Tables updated', `${updated.ref} now sits at ${(updated.tableIds ?? [])
        .map((id) => tablesById.get(id)?.label ?? `#${id}`)
        .join(' + ')}`)
      onSaved(updated)
      onClose()
    } catch (error) {
      setConflict(error.message)
      toast.error('Could not assign tables', error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      title={`Assign tables · ${row.ref}`}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={save}
            disabled={busy || selected.size === 0}
          >
            {busy ? <Spinner /> : <Check size={15} aria-hidden="true" />}
            {busy ? 'Saving…' : 'Save tables'}
          </button>
        </>
      }
    >
      <p className="mb-3 text-sm text-mute">
        {row.name} · {guestsWord(row.guests)} · {row.date} at {row.time}
        {selected.size > 0 ? (
          <span className={capacity >= row.guests ? 'text-leaf' : 'text-kumkum'}>
            {' '}
            — seats {capacity} of {row.guests} needed
          </span>
        ) : null}
      </p>

      {conflict ? (
        <p role="alert" className="mb-3 rounded-lg border border-kumkum/40 bg-kumkum/10 px-3 py-2 text-xs font-semibold text-kumkum">
          {conflict}
        </p>
      ) : null}

      {loading ? (
        <SkeletonRows rows={5} />
      ) : tables.error ? (
        <ErrorState error={tables.error} onRetry={tables.reload} />
      ) : (
        <ul className="flex flex-col divide-y divide-sand/40 rounded-lg border border-sand/60">
          {(tables.data ?? []).map((table) => {
            const busyBy = busyTables.get(table.id)
            const checked = selected.has(table.id)
            const disabled = !table.active || Boolean(busyBy)
            const label = table.active ? `Table ${table.label} — seats ${table.capacity}` : `Table ${table.label} — inactive`
            return (
              <li key={table.id}>
                <label
                  className={`flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm ${
                    disabled ? 'cursor-not-allowed opacity-55' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[#4b1016]"
                    checked={checked}
                    disabled={disabled}
                    aria-label={label}
                    onChange={toggle(table)}
                  />
                  <Armchair size={15} aria-hidden="true" className="text-mute" />
                  <span className="flex-1">
                    <span className="font-semibold text-ink">{table.label}</span>{' '}
                    <span className="text-mute">· seats {table.capacity}</span>
                    {busyBy ? (
                      <span className="block text-[11px] font-medium text-kumkum">
                        Taken by {busyBy.name} ({busyBy.time}) {busyBy.status !== 'confirmed' ? `· ${busyBy.status}` : ''}
                      </span>
                    ) : null}
                    {!table.active ? (
                      <span className="block text-[11px] font-medium text-mute">Inactive — not offered to guests</span>
                    ) : null}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-mute">
        Only tables that seat the party and are free at this time can be selected; the server double-checks
        every assignment.
      </p>
    </Modal>
  )
}
