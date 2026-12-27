/**
 * schemas.js — the shared Zod validation schemas for public and admin routes.
 */
import { z } from 'zod'
import { isValidDateStr, minutesOf } from './ist.js'

export const RESERVATION_STATUSES = [
  'pending',
  'confirmed',
  'seated',
  'completed',
  'cancelled',
  'no_show',
]

const DATE_SCHEMA = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  .refine(isValidDateStr, { message: 'date is not a real calendar date' })

const TIME_SCHEMA = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, {
  message: 'time must be HH:mm (24-hour)',
})

/** Indian mobile: strip spaces/dashes/parens, optional +91 or leading 0. */
export const indianPhone = z
  .string()
  .transform((s) => s.replace(/[\s\-()]/g, '').replace(/^(?:\+91|0)?/, ''))
  .refine((s) => /^[6-9]\d{9}$/.test(s), {
    message: 'Please provide a valid Indian mobile number',
  })

/** Public + admin-manual create body. */
export function reservationCreateSchema(maxPartySize) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(2, { message: 'name must be 2–80 characters' })
      .max(80, { message: 'name must be 2–80 characters' }),
    phone: indianPhone,
    guests: z.coerce
      .number()
      .int({ message: 'guests must be a whole number' })
      .min(1, { message: 'guests must be at least 1' })
      .max(maxPartySize, { message: `guests can be at most ${maxPartySize}` }),
    date: DATE_SCHEMA,
    time: TIME_SCHEMA,
    notes: z.string().max(500, { message: 'notes can be at most 500 characters' }).optional().default(''),
  })
}

/** Admin PATCH body: { status } and/or field edits. */
export function reservationPatchSchema(maxPartySize) {
  return z.object({
    status: z.enum(RESERVATION_STATUSES).optional(),
    name: z.string().trim().min(2).max(80).optional(),
    phone: indianPhone.optional(),
    guests: z.coerce
      .number()
      .int({ message: 'guests must be a whole number' })
      .min(1, { message: 'guests must be at least 1' })
      .max(maxPartySize, { message: `guests can be at most ${maxPartySize}` })
      .optional(),
    date: DATE_SCHEMA.optional(),
    time: TIME_SCHEMA.optional(),
    notes: z.string().max(500).optional(),
    tableIds: z
      .array(z.number().int().positive())
      .min(1, { message: 'tableIds must contain at least one table' })
      .max(20)
      .optional(),
  })
}

/** Reservations list / CSV export query params. */
export const listQuerySchema = z.object({
  from: DATE_SCHEMA.optional(),
  to: DATE_SCHEMA.optional(),
  status: z.enum(RESERVATION_STATUSES).optional(),
  q: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
})

/** Availability query params (guests bounds are checked against maxPartySize at the call site). */
export function availabilityQuerySchema(maxPartySize) {
  return z.object({
    date: z.string().optional(),
    guests: z.coerce
      .number()
      .int({ message: 'guests must be a whole number' })
      .min(1, { message: 'guests must be at least 1' })
      .max(maxPartySize, { message: `guests can be at most ${maxPartySize}` }),
  })
}

/** Tables: label 1..40 chars, capacity 1..20. */
export const tableCreateSchema = z.object({
  label: z.string().trim().min(1, { message: 'label is required' }).max(40, { message: 'label can be at most 40 characters' }),
  capacity: z.coerce
    .number()
    .int({ message: 'capacity must be a whole number' })
    .min(1, { message: 'capacity must be at least 1' })
    .max(20, { message: 'capacity can be at most 20' }),
  active: z.boolean().optional().default(true),
})

export const tablePatchSchema = z.object({
  label: z.string().trim().min(1, { message: 'label cannot be empty' }).max(40).optional(),
  capacity: z.coerce
    .number()
    .int({ message: 'capacity must be a whole number' })
    .min(1, { message: 'capacity must be at least 1' })
    .max(20, { message: 'capacity can be at most 20' })
    .optional(),
  active: z.boolean().optional(),
})

const hhmmSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'expected HH:mm' })

const windowSchema = z
  .object({ open: hhmmSchema, close: hhmmSchema })
  .refine((w) => minutesOf(w.close) > minutesOf(w.open), {
    message: 'window close must be after open',
  })

const daySchema = z.object({
  closed: z.boolean(),
  windows: z.array(windowSchema).max(2, { message: 'at most 2 windows per weekday' }),
})

/** hours: all seven weekdays ("0"=Sunday … "6"=Saturday). */
export const hoursSchema = z.object({
  '0': daySchema,
  '1': daySchema,
  '2': daySchema,
  '3': daySchema,
  '4': daySchema,
  '5': daySchema,
  '6': daySchema,
})

/** PUT /api/admin/settings { settings } — validated per key. */
export const settingsSchema = z.object({
  settings: z.object({
    hours: hoursSchema.optional(),
    slotInterval: z.number().int().min(5).max(120).optional(),
    diningDuration: z.number().int().min(30).max(240).optional(),
    lastSeatingBuffer: z.number().int().min(0).max(120).optional(),
    maxPartySize: z.number().int().min(1).max(20).optional(),
    bookingWindowDays: z.number().int().min(1).max(60).optional(),
    bookingsOpen: z.boolean().optional(),
    showPrices: z.boolean().optional(),
    contact: z.record(z.string(), z.string()).optional(),
    social: z.record(z.string(), z.string()).optional(),
  }),
})

/** Local static images or HTTPS photos; no arbitrary URI schemes. */
const menuImage = z.string().trim().max(500).refine(value => {
  if (!value) return true
  if (value.startsWith('/images/')) return /^\/images\/[a-z0-9_./-]+$/i.test(value) && !value.split('/').includes('..')
  try { const url = new URL(value); return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password }
  catch { return false }
}, 'Use an HTTPS image URL or a local /images/ path')

/** Menu item create body. */
export const menuCreateSchema = z.object({
  category: z.string().trim().min(1, { message: 'category is required' }).max(40),
  name_en: z.string().trim().min(1, { message: 'name_en is required' }).max(120),
  name_ta: z.string().max(240).optional().default(''),
  description_en: z.string().max(600).optional().default(''),
  description_ta: z.string().max(600).optional().default(''),
  era: z.enum(['traditional', 'contemporary']).optional().default('traditional'),
  veg: z.boolean().optional().default(true),
  price: z.number().int().min(0).nullable().optional().default(null),
  available: z.boolean().optional().default(true),
  featured: z.boolean().optional().default(false),
  image: menuImage.optional().default(''),
  sort: z.number().int().min(0).optional().default(0),
  sample: z.boolean().optional().default(false),
})

/** Menu item PATCH body — every field optional, price may be null (cleared). */
export const menuPatchSchema = z.object({
  category: z.string().trim().min(1).max(40).optional(),
  name_en: z.string().trim().min(1).max(120).optional(),
  name_ta: z.string().max(240).optional(),
  description_en: z.string().max(600).optional(),
  description_ta: z.string().max(600).optional(),
  era: z.enum(['traditional', 'contemporary']).optional(),
  veg: z.boolean().optional(),
  price: z.number().int().min(0).nullable().optional(),
  available: z.boolean().optional(),
  featured: z.boolean().optional(),
  sample: z.boolean().optional(),
  image: menuImage.optional(),
  sort: z.number().int().min(0).optional(),
})
