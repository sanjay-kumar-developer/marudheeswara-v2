/**
 * OverviewScreen.jsx — the desk's first screen: covers/pending stats, a
 * "needs action" pending list with one-tap Confirm/Cancel, today's bookings
 * as a time-sorted timeline, and a hand-rolled SVG bar chart for the next
 * 7 days (no chart library). Refreshes on window focus and every 30 s.
 */
import { useMemo, useState } from 'react'
import { Ban, Check, Clock, RefreshCw, Users } from 'lucide-react'
import { apiGet, apiPatch, queryString } from './api.js'
import { ACTION_META, STATUS_META, guestsWord, tableLabelsFor } from './display.js'
import { useAsyncData, useAutoRefresh, useToday } from './hooks.js'
import { useToast } from './useToast.js'
import { ErrorState, Skeleton, Spinner, StatusBadge } from './ui.jsx'
import { clockOfIso, dayLabelShort } from './time.js'

function SectionHeading({ title, hint }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
      {hint ? <p className="text-[11px] font-medium text-mute">{hint}</p> : null}
    </div>
  )
}

/** Hand-rolled SVG bar chart of the next 7 days. */
function WeekChart({ week, today }) {
  const max = Math.max(1, ...week.map((day) => day.reservations))
  const slots = week.length
  const width = slots * 44
  const height = 118
  const baseline = 88
  const summary = week.map((day) => `${dayLabelShort(day.date)} ${day.reservations}`).join(', ')
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full"
      role="img"
      aria-label={`Reservations for the next 7 days starting today: ${summary}`}
    >
      {week.map((day, index) => {
        const barHeight = day.reservations > 0 ? 6 + (day.reservations / max) * 66 : 0
        const x = index * 44 + 10
        const isToday = day.date === today
        return (
          <g key={day.date}>
            <title>{`${dayLabelShort(day.date)} — ${day.reservations} reservations, ${day.covers} covers`}</title>
            {day.reservations > 0 ? (
              <rect
                x={x}
                y={baseline - barHeight}
                width={24}
                height={barHeight}
                rx={5}
                className={isToday ? 'fill-maroon' : 'fill-brass'}
              />
            ) : (
              <rect x={x + 7} y={baseline - 5} width={10} height={5} rx={2.5} className="fill-sand/60" />
            )}
            <text
              x={x + 12}
              y={baseline - barHeight - 6}
              textAnchor="middle"
              className="fill-mute text-[11px] font-semibold"
            >
              {day.reservations}
            </text>
            <text
              x={x + 12}
              y={baseline + 18}
              textAnchor="middle"
              className={`text-[10px] font-bold uppercase ${isToday ? 'fill-maroon' : 'fill-mute'}`}
            >
              {dayLabelShort(day.date)}
            </text>
          </g>
        )
      })}
      <line x1="0" y1={baseline + 4} x2={width} y2={baseline + 4} className="stroke-sand" strokeWidth="1" />
    </svg>
  )
}

function StatCard({ icon: Icon, label, value, loading }) {
  return (
    <div className="card flex flex-col gap-1 p-4">
      <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-mute uppercase">
        <Icon size={14} aria-hidden="true" /> {label}
      </span>
      {loading ? (
        <Skeleton className="h-8 w-14" />
      ) : (
        <span className="num font-display text-3xl font-semibold text-maroon">{value}</span>
      )}
    </div>
  )
}

/** One timeline row: time on the left, booking details on the right. */
function TimelineRow({ row, tablesById }) {
  const inactive = row.status === 'cancelled' || row.status === 'no_show'
  const tint = row.status === 'seated' ? 'bg-turmeric' : row.status === 'confirmed' ? 'bg-leaf' : 'bg-brass'
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      <div className="num w-12 shrink-0 pt-0.5 text-sm font-bold text-maroon">{row.time}</div>
      <div className="relative -ml-1 flex-1 border-l border-sand/70 pl-4">
        <span
          aria-hidden="true"
          className={`absolute top-1.5 -left-[5px] h-2.5 w-2.5 rounded-full ring-2 ring-jasmine ${inactive ? 'bg-kumkum' : tint}`}
        />
        <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${inactive ? 'opacity-70' : ''}`}>
          <span className={`text-sm font-semibold text-ink ${row.status === 'cancelled' ? 'line-through' : ''}`}>
            {row.name}
          </span>
          <span className="text-xs text-mute">{guestsWord(row.guests)}</span>
          <StatusBadge status={row.status} />
        </div>
        <p className="mt-0.5 text-xs text-mute">
          {row.ref} · Tables {tableLabelsFor(row.tableIds, tablesById)} · Source {row.source}
        </p>
      </div>
    </li>
  )
}

export function OverviewScreen() {
  const toast = useToast()
  const today = useToday()
  const [tick, refresh] = useAutoRefresh(30_000)

  const summary = useAsyncData(() => apiGet('/api/admin/summary'), [tick])
  const tables = useAsyncData(() => apiGet('/api/admin/tables'), [tick])
  const todayList = useAsyncData(
    () => apiGet(`/api/admin/reservations${queryString({ from: today, to: today, limit: 200 })}`),
    [today, tick]
  )
  const pendingList = useAsyncData(
    () => apiGet(`/api/admin/reservations${queryString({ status: 'pending', from: today, limit: 25 })}`),
    [today, tick]
  )

  const tablesById = useMemo(
    () => new Map((tables.data ?? []).map((table) => [table.id, table])),
    [tables.data]
  )

  const [busyIds, setBusyIds] = useState(() => new Set())

  const actOn = async (row, action) => {
    const meta = ACTION_META[action]
    if (!meta || busyIds.has(row.id)) return
    setBusyIds((prev) => new Set(prev).add(row.id))
    try {
      await apiPatch(`/api/admin/reservations/${row.id}`, { status: meta.status })
      toast.success(`${row.name} marked ${STATUS_META[meta.status].label.toLowerCase()}`)
      refresh()
    } catch (error) {
      toast.error('Could not update the reservation', error.message)
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev)
        next.delete(row.id)
        return next
      })
    }
  }

  const week = summary.data?.week ?? []
  const ariaUpdated = summary.stamp ? `Updated ${clockOfIso(summary.stamp)}` : undefined

  return (
    <section aria-labelledby="overview-heading">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h1 id="overview-heading" className="font-display text-2xl font-semibold text-maroon">
            Today
          </h1>
          <p className="mt-0.5 text-xs text-mute">
            Live view — refreshes every 30 seconds{ariaUpdated ? ` · ${ariaUpdated}` : ''}
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={refresh}>
          <RefreshCw size={14} aria-hidden="true" /> Refresh
        </button>
      </div>

      {/* stat cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <StatCard icon={Users} label="Covers" value={summary.data?.today?.covers ?? 0} loading={summary.loading} />
        <StatCard icon={Clock} label="Bookings" value={summary.data?.today?.reservations ?? 0} loading={summary.loading} />
        <StatCard icon={RefreshCw} label="Pending" value={summary.data?.pending ?? 0} loading={summary.loading} />
      </div>

      {/* pending — needs action */}
      <div className="card mt-4">
        <div className="flex items-baseline justify-between gap-3 border-b border-sand/60 px-4 py-3">
          <h2 className="font-display text-lg font-semibold text-ink">Needs action</h2>
          <p className="text-[11px] font-medium text-mute">Pending from today onwards</p>
        </div>
        {pendingList.loading && pendingList.data === undefined ? (
          <div className="p-4" aria-label="Loading pending reservations">
            <div className="flex flex-col gap-2">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-11 w-full" />
              ))}
            </div>
          </div>
        ) : pendingList.error ? (
          <ErrorState error={pendingList.error} onRetry={pendingList.reload} />
        ) : (pendingList.data?.rows ?? []).length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-mute">
            Nothing waiting — every booking has been handled.
          </p>
        ) : (
          <ul className="divide-y divide-sand/40">
            {pendingList.data.rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {row.name} <span className="font-normal text-mute">· {guestsWord(row.guests)}</span>
                  </p>
                  <p className="num mt-0.5 text-xs text-mute">
                    {row.date === today ? 'Today' : row.date} · {row.time} · {row.ref}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn btn-leaf btn-sm"
                    onClick={() => actOn(row, 'confirm')}
                    disabled={busyIds.has(row.id)}
                    aria-label={`Confirm reservation ${row.ref} for ${row.name}`}
                  >
                    {busyIds.has(row.id) ? <Spinner size={13} /> : <Check size={13} aria-hidden="true" />}
                    Confirm
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => actOn(row, 'cancel')}
                    disabled={busyIds.has(row.id)}
                    aria-label={`Cancel reservation ${row.ref} for ${row.name}`}
                  >
                    <Ban size={13} aria-hidden="true" />
                    Cancel
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* timeline */}
        <div className="card">
          <div className="border-b border-sand/60 px-4 py-3">
            <SectionHeading title="Today's timeline" />
          </div>
          {todayList.loading && todayList.data === undefined ? (
            <div className="p-4" aria-label="Loading today's bookings">
              <div className="flex flex-col gap-2">
                {[0, 1, 2, 3].map((index) => (
                  <Skeleton key={index} className="h-10 w-full" />
                ))}
              </div>
            </div>
          ) : todayList.error ? (
            <ErrorState error={todayList.error} onRetry={todayList.reload} />
          ) : (todayList.data?.rows ?? []).length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-mute">No bookings for today yet.</p>
          ) : (
            <ol className="p-4 pl-6">
              {todayList.data.rows.map((row) => (
                <TimelineRow key={row.id} row={row} tablesById={tablesById} />
              ))}
            </ol>
          )}
        </div>

        {/* week chart */}
        <div className="card">
          <div className="border-b border-sand/60 px-4 py-3">
            <SectionHeading title="Next 7 days" hint="Reservations per day" />
          </div>
          <div className="p-4">
            {summary.loading && !summary.data ? (
              <Skeleton className="h-32 w-full" />
            ) : week.length === 0 ? (
              <ErrorState error={summary.error} onRetry={summary.reload} title="Could not load the week" />
            ) : (
              <WeekChart week={week} today={today} />
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
