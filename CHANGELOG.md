# Venue-led experience redesign — 27 December 2026

- Replaced the skyline hero with the supplied dining-room photograph; moved Madurai into the cultural narrative.
- Redesigned the public experience around terracotta, amber light, woven textures, murals, sage seating and ceramics.
- Added an interactive four-part interior study and full-image view; rebuilt hospitality, signature presentation, visit/reservation layout and public styling.
- Preserved the bilingual site, staff tools, database-first reservations, reviews, promotions, lightweight intro, accessible scroll motion and lazy 3D fallback.
- No new production dependencies or backend changes.

# Guest experience update — 27 December 2026

- Database-first reservations with the same reference in WhatsApp and the staff dashboard. Idempotent request keys and explicit offline/failure states.
- Category-filtered continuous 3D marquee for special dishes, events, occasions and food offers; staff controls retain image upload and date scheduling.
- Bilingual guest reviews, real attributed District summaries and dated Google listing snapshot; guest star-rating form and authenticated moderation.
- Additive migrations preserve existing reservations, banner images and staff edits. No new runtime dependencies.
- 33 API tests passing, including the new retry/reviews/categories cases.

# Node.js 24 compatibility fix

- Migrated the backend from better-sqlite3 to built-in node:sqlite.
- Preserved SQLite schema, WAL settings, parameter binding, immediate transactions, and JWT auth.
- Updated dependency locks and added database/admin regression tests.
- See WINDOWS-STARTUP.md for setup and verification.

# Changelog

## v6 — reservation backend + admin dashboard (in progress)

### Part A — fix what v5 got wrong (A1–A5)

- **A1 · Preloader rebuilt to the original brief** (`src/components/Preloader.jsx`)
  - Six pillar pairs (was four) with carved capitals, brackets, edge
    highlight/shadow gradients and per-pair depth fog; a fog vignette wraps
    the hall so the far end dissolves.
  - The carved double doors now start **small at the far end** (scale 0.14,
    set before first paint) and **grow to fill the frame** as the camera
    dollies in — by swing time they overfill the viewport, so no box edges or
    letterboxing are ever visible. Full-bleed from frame one.
  - Client logo rendered at 96 px (was 86), lit by the lamps.
  - Sequence ~4 s: dolly → lamps ignite one by one (flicker + dust motes) →
    brand revealed in the lamplight as the doors grow → doors swing open
    (rotateY) onto the already-rendered hero (entrance starts as they open).
  - Kept: skip button/click/Escape, once per session, `?preloader=1`,
    reduced-motion = 0.6 s logo fade, scroll locked only while playing.
- **A2 · Mobile hero overlap fixed** (`src/sections/Hero.jsx`)
  - On <1024 px the heritage circle now sits **in normal flow below the
    CTAs** (`mt-8`, 32 px clear space) instead of absolutely positioned
    behind them. Verified 360/390/430/768/1280/1440 in EN and TA — no overlap,
    no clipped text (measured gap 68 px at 360 px).
- **A3 · Heritage imagery**
  - Hero circle: licensed **Unsplash** colonnade (warm, symmetrical,
    architecture-only; centre-square crop), local `heritage-hall-{800,1400}.webp`.
  - Soil "Pillars and shade" card: **Wikimedia Commons CC BY-SA 4.0** photo of
    Thirumalai Nayakkar Mahal pillars + ceiling (bottom strip cropped to
    remove distant visitors), local `pillars-hall-{800,1400}.webp`.
  - Both VLM-screened against the imagery guard (no idols, figures, murals,
    sacred symbols, watermarks, people) and logged in `src/data/image-credits.md`.
  - The gradient-only kolam card is now a proper **animated pulli (dot) kolam
    SVG draw** (`src/components/DotKolam.jsx`) — 5×5 dot lattice, interlaced
    chain strands, rounded padi frame, staggered stroke-draw on scroll into
    view. Modern café interior remains only in the Section 5 gallery (sample).
- **A4 · Performance**
  - Postprocessing (Bloom/Vignette) split into its own **lazy chunk**
    (`src/three/StageEffects.jsx`) loaded only for the **high** tier — the
    base 3D chunk no longer carries it (39 KB gz off the base).
  - `maath` dependency **removed** (the one `damp` helper is now local).
  - `import * as THREE` converted to named imports in `Offering.jsx` /
    `textures.js`.
  - `pointerState` moved to its own module (`three/pointerState.js`).
  - Vite `modulePreload` filter extended to the StageEffects chunk.
  - Numbers (gzip): ThaliStage **298 → 258 KB** (+39 KB effects chunk, high
    tier only); initial JS **157 KB** (< 200 ✓); CSS 16 KB. Deviation from
    the < 200 KB 3D-chunk target: an *empty* R3F scene measures ~251 KB gz on
    this stack (three core 102 + R3F/react-reconciler 149), so 200 KB gz is
    unreachable without abandoning R3F — documented in the final report.
- **A5 · Quality pass**
  - Lint warnings **44 → 16** (the remaining 16 are React-Compiler
    purity/immutability advisories inside the 3D scene internals — left
    untouched deliberately, fixing them would mean restructuring a working
    scene). Zero lint errors; build stays green.
  - Fixed: `set-state-in-effect` (useMedia rewritten on `useSyncExternalStore`;
    Hero/Hospitality/SplitWords derived-state rewrites; Culinary pulse key
    derived from the dish count), `refs-in-render` (Preloader `doneRef` kept
    fresh via effect), `fast-refresh` (i18n and order context/hooks split
    into single-export-kind modules; all consumer imports rewired),
    `use-memo` inline function, all unused imports/vars removed.
  - Browser pass (390/430/768/1280/1440 EN + TA): add-to-order → "Your
    table" → Send on WhatsApp ✓; `?q=low` renders zero canvases (static
    thali) ✓; Escape closes the gallery lightbox and the mobile menu ✓; zero
    console errors / page errors ✓. Reduced-motion paths verified by code
    inspection (0.6 s logo fade, corridor hidden, static thali tier).

### Part B — reservation backend (new `/server`)

- Express 4 + better-sqlite3 (WAL) + zod + jsonwebtoken + bcryptjs + helmet +
  express-rate-limit + cookie-parser; its own `server/package.json`.
- Tables: settings (JSON per key), dining_tables, reservations, menu_items;
  menu seeded from `src/data/site.js` (26 dishes, all `sample:1`); SAMPLE
  hours (Mon closed, Tue–Sun lunch+dinner) and 10 SAMPLE tables.
- Allocation: best-fit single table → combine ≤3 tables → Full; occupancy =
  pending|confirmed|seated; allocate+insert inside `BEGIN IMMEDIATE` (the
  concurrency test fires two parallel bookings at the last free table and
  asserts exactly one succeeds).
- Public API: config / menu (price only when showPrices) / availability
  (Full slots labelled, never table details) / POST reservations (zod,
  honeypot, IST Indian-phone normalization, 5/hour/IP) / track by ref+phone
  last-4 / cancel (≥2h before slot).
- Admin API: cookie JWT (httpOnly, SameSite=Strict, Secure in prod, 8h),
  login rate-limited 5/15min, summary, reservations list/detail/patch/manual
  create, CSV export with formula-injection escaping, tables/menu/settings
  CRUD, table-delete blocked while future reservations reference it.
- Security: helmet CSP (prod), no CORS, parameterised SQL only, production
  boot guard (JWT_SECRET ≥32 chars + admin password required), `.env.example`.
- Root scripts: dev:all (concurrently), start (serves dist + /api + SPA
  fallback incl. /admin/*), seed, test:api; Vite dev proxy /api → :4000.
- Tests: `node:test` — 21/21 green (auth 401 route table, validation,
  allocation, concurrency, cancel rules, CSV escaping).

### Part C — admin dashboard at /admin (new `src/admin/`)

- Entry split: `src/main.jsx` lazily imports `src/admin/AdminApp` for
  `/admin/*` paths, `src/site.jsx` (the old bootstrap) for everything else —
  the dashboard never loads Lenis, GSAP site effects, the 3D chunk, grain,
  cursor or preloader. No router dependency; `robots.txt` disallows /admin,
  runtime noindex meta, English only, brand tokens via its own
  `src/admin/admin.css` (Tailwind v4 CSS-first).
- Screens: Login (password only, errors, session-expiry redirect), Overview
  (today timeline, needs-action list with one-tap Confirm/Cancel, covers/
  pending stats, hand-rolled SVG 7-day chart, focus + 30s refresh),
  Reservations (date-range/status/search filters, row actions, status badges,
  New-reservation drawer with live availability chips, Export CSV honouring
  filters, cards on mobile), Tables & capacity (CRUD + per-day allocation
  grid tables × slots), Menu (grouped by category, inline availability +
  price editing, EN/TA edit drawer, show-prices switch, SAMPLE banner while
  seed items remain), Settings (weekly hours editor, slot config, booking
  switch, contact/social).
- Mobile-first staff tool: bottom tab bar on phones, left rail on desktop,
  ≥44px tap targets, native controls, visible focus, toasts (aria-live),
  loading/empty/error states everywhere, drawers with Escape + focus
  handling.
- Verified end-to-end against the live API (login incl. wrong password and
  rate limit, one-tap confirm, manual booking via drawer with live
  availability, both directions of availability/price toggles persisted to
  the DB, allocation grid, settings editor, CSV export 200 with filters,
  390px + 1440px layouts, zero console/page errors on the final build).

### Part D — public site wired to the API (with full v5 fallback)

- New `src/lib/api.js` (silent-fail fetch wrapper, 4.5 s timeout) and
  `src/hooks/{SiteDataProvider,useSiteData,siteDataContext}`: loads
  /api/public/config + /menu once; unreachable → the v5 static data with no
  console errors.
- Reservation card (`src/sections/Beyond.jsx`): date chips = open days
  within the booking window (IST, Mondays skipped per live hours); time
  chips from /availability per date + party size with Full slots disabled
  and labelled; submit POSTs to the API → real MRD-XXXXXX reference,
  status Pending, "Confirm on WhatsApp" prefilled with the reference (the
  "Demo reference" label is gone). API unreachable mid-session or offline →
  exactly the v5 WhatsApp-composed request with a subtle note. New "Track
  my booking" form (reference + last 4 phone digits): status lookup with
  colour-coded badges and a two-step cancel that respects the ≥2 h rule.
- Menu (`Culinary.jsx` + order drawer): dishes, availability ("Not
  available today" + disabled add) and prices come from the API when
  reachable (showPrices honoured; totals only then); the Signature plates
  rail resolves its dishes to the live menu (availability-aware). Sample
  note disappears automatically once no sample items remain.
- Visit + Footer: opening hours, WhatsApp/phone/directions and socials from
  /api/public/config; "Open now / Closed" pill only when hours are set;
  empty contact fields are hidden; nothing invented (site.js fallback keeps
  v5 behaviour).
- Every new string has EN + TA entries (i18n parity verified by script:
  199/199 keys identical). Fallback verified on a static host with the API
  down: sample slots, offline note, zero console errors.

### Part E — security, QA, docs, packaging

- Express now serves the bundle with gzip (`compression`, server-only
  dependency) — 305 KB raw → 95 KB on the wire for the main site chunk.
- Verified end-to-end: public booking → admin confirm → Track form shows
  Confirmed → guest cancel → tables freed (server tests + live UI pass);
  manual reservation via the admin drawer; CSV export honours filters;
  menu availability + price switch + hours changes all reflected on the
  public site; login rate limit (429 after 5 attempts); every /api/admin/*
  route 401s unauthenticated (21/21 node:tests).
- Responsive sweep, public (EN + தமிழ்) and admin, at 360/390/768/1280/1440:
  zero horizontal overflow, zero console/page errors; ?q=low renders no
  canvas (static thali).
- Lighthouse 12 (mobile, headless): 46 with the cinematic preloader (default)
  / 47 without; CLS 0; initial JS 161 KB gz. The 80+ target was not met —
  see FINAL-REPORT.md for the analysis and recommendations.
- README rewritten for v6 (setup, env, seed, dev:all, start, deploy, admin
  password, folder map, API reference, awaiting-confirmation list).

## Cinematic edition — 2026-12-24

- Reworked the public hero, heritage, Tamil hospitality, navigation, menu presentation, reservation section and staff shell.
- Preserved existing restaurant workflows, bilingual content, temple-style preloader and lazy thali stage; improved animation lifecycle, mobile behavior and contact fallbacks.
- Added local-only demo setup and included a production build. No new package dependencies.

### Skyline follow-up

- User-supplied Madurai skyline replaces the food hero; adapted mobile composition and contrast.
- Lightweight 2.25-second corridor entrance using a static raster and split CSS panels; deferred initial WebGL probing.

### Scroll and staff workflow update

- Added desktop scroll-scrubbed photo movement, hero departure, a scroll-controlled hospitality slider with manual override, and lightweight section arrivals; deferred below-fold triggers.
- Expanded menu management: quick create, category create, live search/filter, bilingual dishes, verified sample state and actual featured/photo presentation.

### High-resolution hero and lightweight interactive plate

- Replaced the intermediate skyline with the supplied 1672 × 941 WebP and a responsive 800 × 450 version; matching preload and image sources.
- Added a visible fixed 4px brass scroll-progress strip.
- Replaced continuous plate motion, particles, moving lights, bloom and dynamic shadows with still brass lighting, subtle local pointer tilt and brief bowl-settling animations. Rendering is demand-driven and capped at 30 invalidations/s during interaction; the idle stage does not render. Default mobile is photographic; low and reduced-motion remain canvas-free.

### Offers & Events carousel

- Added the continuously moving CSS 3D poster ribbon between menu and booking.
- Staff can upload photos, replace/edit, schedule, reorder, publish/unpublish,
  and delete banners using an authenticated content manager. Uploaded photos
  persist inside the existing SQLite database.
- Marked example slides as previews, with a one-time seed marker and a
  canvas-free native reduced-motion rail.

## Sangam edition — 30 December 2026

- Added the owner's official primary English (vector conversion of the supplied PDF) and Tamil wordmarks to the header, footer and curtain intro; retained the official “A Sangam of Flavours” tagline.
- Replaced the hero with a responsive Madurai skyline and desktop scroll-driven dissolve into the actual restaurant interior. Touch and reduced-motion visitors get an ordinary photographic entrance.
- Expanded the heritage chapter with architectural and jasmine imagery, made the hospitality chapter warmer, and gave featured dishes a staggered desktop editorial layout. Existing menu, order, booking, promotions, reviews and admin data flows remain unchanged.
- Restored a short original two-stage curtain entrance using compositor transforms only; keeps session-once, skip, Escape, reduced-motion and timeout behavior.
