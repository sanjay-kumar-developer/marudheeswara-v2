# Marudheeswara — server (Part B)

Express + built-in node:sqlite (WAL) API for reservations, the menu and admin.
One Node service: in production it serves **both** the built static site
(`../dist`, with SPA fallback for `/` and `/admin/*`) **and** `/api/*`.

## Stack

Node 24 LTS · Express 5 · built-in node:sqlite (WAL mode) · zod · jsonwebtoken ·
bcryptjs · helmet · express-rate-limit · cookie-parser. No CORS anywhere —
same-origin only.

## Quick start

```bash
cd server
npm install
cp .env.example .env          # then edit JWT_SECRET / ADMIN_PASSWORD
npm run seed                 # sample data (idempotent; --fresh deletes the DB first)
npm run dev                  # API on :4000 with --watch
```

From the **project root**:

```bash
npm run dev:all   # Vite (:3000, proxies /api → :4000) + the API together
npm run seed      # seed the DB
npm start         # production: Express serves dist/ + /api (build the site first)
npm run test:api  # the server test suite (node:test)
```

## Environment (server/.env)

| Variable              | Default                  | Notes                                                              |
| --------------------- | ------------------------ | ------------------------------------------------------------------ |
| `PORT`                | `4000`                   | API (and static, in prod) port                                     |
| `NODE_ENV`            | `development`            | `production` enforces the secret guards below + strict CSP          |
| `JWT_SECRET`          | —                        | HS256 secret for the admin cookie, ≥ 32 chars. **Required in prod** |
| `ADMIN_PASSWORD`      | —                        | Plain password, bcrypt-hashed at boot (dev convenience)             |
| `ADMIN_PASSWORD_HASH` | —                        | bcryptjs hash — preferred for production                            |
| `DB_PATH`             | `./data/marudheeswara.db`| SQLite file; relative paths resolve against `server/`              |
| `TZ`                  | `Asia/Kolkata`           | Reference only — IST (UTC+5:30) is computed arithmetically, never via TZ |

The server **refuses to start** in production if `JWT_SECRET` is missing or
shorter than 32 chars, or if neither `ADMIN_PASSWORD` nor
`ADMIN_PASSWORD_HASH` is set.

## Tests

```bash
npm test        # node --test test/  (uses global fetch, no test dependencies)
```

## API summary

Public (no auth, rate-limited): `GET /api/public/config`, `GET /api/public/menu`,
`GET /api/public/availability?date=YYYY-MM-DD&guests=N`,
`POST /api/public/reservations`, `GET /api/public/reservations/:ref?phone=1234`,
`POST /api/public/reservations/:ref/cancel`.

Admin (JWT httpOnly cookie `mrw_admin`, `POST /api/admin/login` first):
`/api/admin/me`, `/logout`, `/summary`, `/reservations` (list/create/patch),
`/reservations/:id`, `/export.csv`, `/tables`, `/menu`, `/settings`.

Errors are always `{ error: { code, message, details? } }`.

## Timezone

All "today / now / past slot" logic uses **Asia/Kolkata** (UTC+5:30, fixed, no
DST) computed arithmetically from UTC — it never depends on `process.env.TZ`.
Dates are stored as `YYYY-MM-DD`, times as `HH:mm`.

## Deployment

Deploy **one Node service** (e.g. a small VPS, Railway, Render, Fly.io) with a
**persistent disk for the SQLite file** (`DB_PATH`). `npm run build` the site,
then `npm start` — Express serves `dist/` and `/api` from the same origin, so
no CORS is needed and the admin SPA fallback (`/admin/*` → `index.html`)
works.

Static-only hosts (Vercel, Netlify without functions, GitHub Pages) **cannot
run this server** — there is no Node process and no persistent disk for
SQLite. If the site is deployed static-only, it simply falls back to its
built-in **WhatsApp-only fallback** (ordering and unsaved reservation requests via WhatsApp links, when a contact is configured; no live booking records).

## Sample data

Everything the seed writes is **SAMPLE**: opening hours (Monday closed,
Tuesday–Sunday 12:00–14:30 & 19:00–22:00), tables T1–T10 (capacities
2,2,2,4,4,4,4,6,6,8) and the menu imported from `src/data/site.js`. Replace
via the admin settings/menu endpoints before go-live.

### Offers & Events

- GET /api/public/promotions: enabled banners inside the inclusive IST date
  window, ordered by sort/id. GET /api/public/promotions/:id/image: uploaded
  image for a currently public banner.
- Authenticated GET/POST /api/admin/promotions, PUT/PATCH/DELETE
  /api/admin/promotions/:id, GET /api/admin/promotions/:id/image.
- POST/PUT support imagePath (local /images or HTTPS) or imageUpload (base64
  WebP/JPEG data URL). Size is limited to 1 MB decoded; the larger JSON parser
  is mounted after JWT authentication only. PATCH supports active/sort.
  Responses include image URLs, never inline BLOBs.
- The schema migration is additive. The seed marker in app_meta prevents
  deleted example banners from reappearing. Up to 40 banners. Persist and back
  up DB_PATH to retain both content metadata and uploaded images.

### Booking retry safety and guest reviews

- POST /api/public/reservations accepts an optional UUID-like `requestId`.
  An identical retry returns 200 and the original reservation reference;
  a new booking returns 201. Reuse with different details returns 409.
  The hashed request fingerprint and reservation ID are inserted in the same
  immediate transaction that allocates the table. No WhatsApp API or
  automatic message sending is involved.
- GET /api/public/reviews returns published reviews only. POST accepts
  `author`, integer `rating` (1–5), `text_en`, optional `text_ta` and honeypot.
  All submissions are pending, regardless of input publication flags.
  Public submission rate limit: three per hour per IP.
- Authenticated GET/POST /api/admin/reviews and PUT/PATCH/DELETE
  /api/admin/reviews/:id. PATCH only changes publication/order.
  External review sources need HTTPS links; their name, rating and provenance
  are immutable after creation. Changed review text is labelled as summary.
  Limit: 250 reviews. The source seed is one-time and does not undo staff edits.
- Migrations are additive: `reservation_requests`, `guest_reviews` and a
  `promotions.kind` column for dish/occasion. Run `npm run seed` after updating;
  never use --fresh on a database with real content.
