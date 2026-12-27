/**
 * ReservationsScreen.jsx — the searchable, filterable booking list.
 *
 * Filters: date range + status chips + search (name / phone / ref, debounced).
 * Row actions: Confirm · Seat · Complete · No-show · Cancel · Edit · Assign
 * tables (contextual). "New reservation" opens the live-availability drawer.
 * "Export CSV" downloads the server export honouring the current filters.
 * The table collapses to cards on phones. Refreshes on focus + every 30 s.
 */
import { useMemo, useState } from 'react'
import {
  Ban,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Pencil,
  Search,
  Table2,
  Utensils,
  X,
} from 'lucide-react'
import { apiGet, apiPatch, downloadFile, queryString } from './api.js'
import {
  ACTION_META,
  NEXT_ACTIONS,
  RESERVATION_STATUSES,
  STATUS_META,
  SOURCE_LABELS,
  guestsWord,
  isActionable,
  phoneDisplay,
  tableLabelsFor,
} from './display.js'
import { useAsyncData, useAutoRefresh, useDebounced } from './hooks.js'
import { useToast } from './useToast.js'
import { EmptyState, ErrorState, SkeletonRows, Spinner, StatusBadge } from './ui.jsx'
import { ReservationDrawer } from './ReservationDrawer.jsx'
import { AssignTablesDialog } from './AssignTablesDialog.jsx'
import { BOOT_TODAY, addDays, clockOfIso, dayLabel } from './time.js'

const LIMIT = 50

const ACTION_STYLES = {
  confirm: 'btn-leaf',
  seat: 'btn-brass',
  complete: 'btn-outline',
  no_show: 'btn-danger',
  cancel: 'btn-danger',
  reopen: 'btn-outline',
}

const ACTION_ICONS = {
  confirm: Check,
  seat: Utensils,
  complete: Check,
  no_show: Ban,
  cancel: X,
  reopen: Clock,
}

function ActionButtons({ row, busyIds, onAction, onEdit, onAssign }) {
  const moves = NEXT_ACTIONS[row.status] ?? []
  const canAssign = isActionable(row.status)
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {moves.map((action) => {
        const meta = ACTION_META[action]
        const Icon = ACTION_ICONS[action]
        const isBusy = busyIds.has(`${row.id}:${action}`)
        return (
          <button
            key={action}
            type="button"
            className={`btn btn-sm ${ACTION_STYLES[action] ?? 'btn-outline'}`}
            onClick={() => onAction(row, action)}
            disabled={isBusy}
            aria-label={`${meta.label} reservation ${row.ref} for ${row.name}`}
          >
            {isBusy ? <Spinner size={12} /> : Icon ? <Icon size={12} aria-hidden="true" /> : null}
            {meta.label}
          </button>
        )
      })}
      {canAssign ? (
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => onAssign(row)}
          aria-label={`Assign tables to reservation ${row.ref} for ${row.name}`}
        >
          <Table2 size={12} aria-hidden="true" /> Tables
        </button>
      ) : null}
      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={() => onEdit(row)}
        aria-label={`Edit reservation ${row.ref} for ${row.name}`}
      >
        <Pencil size={12} aria-hidden="true" /> Edit
      </button>
    </div>
  )
}

function GuestCell({ row }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold text-ink">{row.name}</p>
      <p className="num truncate text-xs text-mute">
        {phoneDisplay(row.phone)} · {row.ref} · {SOURCE_LABELS[row.source] ?? row.source}
      </p>
    </div>
  )
}

export function ReservationsScreen() {
  const toast = useToast()
  const [tick, refresh] = useAutoRefresh(30_000)
  const config = useAsyncData(() => apiGet('/api/public/config'), [])
  const tables = useAsyncData(() => apiGet('/api/admin/tables'), [tick])

  const [from, setFrom] = useState(BOOT_TODAY)
  const [to, setTo] = useState(() => addDays(BOOT_TODAY, 13))
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const query = useDebounced(search.trim(), 350)
  const [page, setPage] = useState(1)

  const [busyIds, setBusyIds] = useState(() => new Set())
  const [exporting, setExporting] = useState(false)
  const [drawer, setDrawer] = useState(null) // { mode, row } | null
  const [assignRow, setAssignRow] = useState(null)

  const list = useAsyncData(
    () =>
      apiGet(
        `/api/admin/reservations${queryString({ from, to, status: status || undefined, q: query || undefined, page, limit: LIMIT })}`
      ),
    [from, to, status, query, page, tick]
  )

  const tablesById = useMemo(
    () => new Map((tables.data ?? []).map((table) => [table.id, table])),
    [tables.data]
  )

  const rows = list.data?.rows ?? []
  const total = list.data?.total ?? 0
  const pages = list.data?.pages ?? 1
  const filtersActive = Boolean(from || to || status || query)
  const pastPage = rows.length === 0 && page > pages

  const markBusy = (key, on) => {
    setBusyIds((prev) => {
      const next = new Set(prev)
      if (on) next.add(key)
      else next.delete(key)
      return next
    })
  }

  const onAction = async (row, action) => {
    const meta = ACTION_META[action]
    const key = `${row.id}:${action}`
    if (!meta || busyIds.has(key)) return
    markBusy(key, true)
    try {
      await apiPatch(`/api/admin/reservations/${row.id}`, { status: meta.status })
      toast.success(`${row.name} marked ${STATUS_META[meta.status].label.toLowerCase()}`)
      refresh()
    } catch (error) {
      toast.error('Could not update the reservation', error.message)
    } finally {
      markBusy(key, false)
    }
  }

  const changeFrom = (event) => {
    setFrom(event.target.value)
    setPage(1)
  }
  const changeTo = (event) => {
    setTo(event.target.value)
    setPage(1)
  }
  const changeStatus = (next) => () => {
    setStatus(next)
    setPage(1)
  }
  const changeSearch = (event) => {
    setSearch(event.target.value)
    setPage(1)
  }

  const exportCsv = async () => {
    if (exporting) return
    setExporting(true)
    try {
      await downloadFile(
        `/api/admin/export.csv${queryString({ from, to, status: status || undefined, q: query || undefined })}`,
        `marudheeswara-reservations-${from || 'all'}-to-${to || 'all'}.csv`
      )
      toast.success('CSV downloaded', 'The export matches the current filters.')
    } catch (error) {
      toast.error('Export failed', error.message)
    } finally {
      setExporting(false)
    }
  }

  const clearFilters = () => {
    setFrom('')
    setTo('')
    setStatus('')
    setSearch('')
    setPage(1)
  }

  return (
    <section aria-labelledby="reservations-heading">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="reservations-heading" className="font-display text-2xl font-semibold text-maroon">
            Reservations
          </h1>
          <p className="mt-0.5 text-xs text-mute">
            {list.loading && !list.data
              ? 'Loading bookings…'
              : `${total} ${total === 1 ? 'reservation' : 'reservations'}${filtersActive ? ' matching filters' : ''}${list.stamp ? ` · updated ${clockOfIso(list.stamp)}` : ''}`}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={exportCsv} disabled={exporting}>
            {exporting ? <Spinner size={13} /> : <Download size={13} aria-hidden="true" />} Export CSV
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setDrawer({ mode: 'create', row: null })}>
            <CalendarPlus size={13} aria-hidden="true" /> New reservation
          </button>
        </div>
      </div>

      {/* filter bar */}
      <div className="card mb-4 flex flex-col gap-3 p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={15} aria-hidden="true" className="absolute top-1/2 left-3 -translate-y-1/2 text-mute" />
            <input
              type="search"
              className="input pl-9"
              placeholder="Search name, phone or reference…"
              aria-label="Search reservations"
              value={search}
              onChange={changeSearch}
            />
          </div>
          <div className="flex items-center gap-2">
            <div>
              <label className="sr-only" htmlFor="filter-from">
                From date
              </label>
              <input id="filter-from" type="date" className="input" value={from} onChange={changeFrom} />
            </div>
            <span className="text-xs font-bold text-mute">→</span>
            <div>
              <label className="sr-only" htmlFor="filter-to">
                To date
              </label>
              <input id="filter-to" type="date" className="input" value={to} onChange={changeTo} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="Filter by status">
          <button type="button" className="chip shrink-0" aria-pressed={status === ''} onClick={changeStatus('')}>
            All
          </button>
          {RESERVATION_STATUSES.map((value) => (
            <button
              key={value}
              type="button"
              className="chip shrink-0"
              aria-pressed={status === value}
              onClick={changeStatus(value)}
            >
              {STATUS_META[value].label}
            </button>
          ))}
          {filtersActive ? (
            <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={clearFilters}>
              <X size={12} aria-hidden="true" /> Clear
            </button>
          ) : null}
        </div>
      </div>

      {/* list */}
      {list.loading && !list.data ? (
        <div className="card p-4" aria-label="Loading reservations">
          <SkeletonRows rows={7} />
        </div>
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : pastPage ? (
        <div className="card">
          <EmptyState title={`Page ${page} is empty`} hint="Fewer reservations match these filters now." />
          <div className="flex justify-center pb-5">
            <button type="button" className="btn btn-outline" onClick={() => setPage(1)}>
              Back to first page
            </button>
          </div>
        </div>
      ) : rows.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No reservations found"
            hint={
              filtersActive
                ? 'Try widening the date range or clearing the status filter.'
                : 'New bookings from the website will appear here.'
            }
          />
          {filtersActive ? (
            <div className="flex justify-center pb-5">
              <button type="button" className="btn btn-outline" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <>
          {/* desktop table */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="grid-table">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Guest</th>
                  <th scope="col">Party</th>
                  <th scope="col">Tables</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-sand/10">
                    <td className="num whitespace-nowrap">
                      <span className="font-semibold text-ink">{dayLabel(row.date)}</span>
                      <span className="block text-xs text-mute">{row.time}</span>
                    </td>
                    <td>
                      <GuestCell row={row} />
                    </td>
                    <td className="num whitespace-nowrap text-sm text-ink">{guestsWord(row.guests)}</td>
                    <td className="num whitespace-nowrap text-sm text-ink">
                      {tableLabelsFor(row.tableIds, tablesById)}
                    </td>
                    <td>
                      <StatusBadge status={row.status} />
                    </td>
                    <td>
                      <div className="flex justify-end">
                        <ActionButtons
                          row={row}
                          busyIds={busyIds}
                          onAction={onAction}
                          onEdit={(editRow) => setDrawer({ mode: 'edit', row: editRow })}
                          onAssign={setAssignRow}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* mobile cards */}
          <div className="flex flex-col gap-2 md:hidden">
            {rows.map((row) => (
              <article key={row.id} className="card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{row.name}</p>
                    <p className="num truncate text-xs text-mute">
                      {dayLabel(row.date)} · {row.time} · {row.ref}
                    </p>
                    <p className="num truncate text-xs text-mute">
                      {phoneDisplay(row.phone)} · Tables {tableLabelsFor(row.tableIds, tablesById)}
                    </p>
                  </div>
                  <StatusBadge status={row.status} />
                </div>
                <div className="mt-2.5">
                  <ActionButtons
                    row={row}
                    busyIds={busyIds}
                    onAction={onAction}
                    onEdit={(editRow) => setDrawer({ mode: 'edit', row: editRow })}
                    onAssign={setAssignRow}
                  />
                </div>
              </article>
            ))}
          </div>

          {/* pagination */}
          <nav className="mt-4 flex items-center justify-between gap-2" aria-label="Pagination">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={page <= 1}
            >
              <ChevronLeft size={13} aria-hidden="true" /> Previous
            </button>
            <p className="num text-xs font-semibold text-mute">
              Page {page} of {pages}
            </p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setPage((value) => Math.min(pages, value + 1))}
              disabled={page >= pages}
            >
              Next <ChevronRight size={13} aria-hidden="true" />
            </button>
          </nav>
        </>
      )}

      {/* drawers / dialogs — mounted only while open */}
      {drawer ? (
        <ReservationDrawer
          key={`${drawer.mode}-${drawer.row?.id ?? 'new'}`}
          mode={drawer.mode}
          row={drawer.row}
          config={config.data}
          onClose={() => setDrawer(null)}
          onDone={refresh}
        />
      ) : null}
      {assignRow ? (
        <AssignTablesDialog
          key={`assign-${assignRow.id}`}
          row={assignRow}
          config={config.data}
          onClose={() => setAssignRow(null)}
          onSaved={refresh}
        />
      ) : null}
    </section>
  )
}
