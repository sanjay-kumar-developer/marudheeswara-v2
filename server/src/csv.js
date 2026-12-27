/**
 * csv.js — CSV export with formula-injection protection.
 *
 * Every field is quoted, embedded quotes are doubled, and any cell whose
 * string value starts with = + - @ gets a single quote (') prefixed so
 * spreadsheet apps never evaluate it as a formula.
 */
import { parseTableIds } from './allocation.js'

export const CSV_COLUMNS = [
  'ref',
  'date',
  'time',
  'name',
  'phone',
  'guests',
  'status',
  'tables',
  'source',
  'notes',
  'created_at',
]

/** Escape one CSV cell. */
export function csvCell(value) {
  let s = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

/** Build the export document for raw reservation rows (order: date, time, id). */
export function buildReservationsCsv(rows) {
  const lines = [CSV_COLUMNS.map(csvCell).join(',')]
  for (const row of rows) {
    lines.push(
      [
        row.ref,
        row.date,
        row.time,
        row.name,
        row.phone,
        row.guests,
        row.status,
        parseTableIds(row.table_ids).join('+'),
        row.source,
        row.notes ?? '',
        row.created_at,
      ]
        .map(csvCell)
        .join(',')
    )
  }
  return `${lines.join('\r\n')}\r\n`
}
