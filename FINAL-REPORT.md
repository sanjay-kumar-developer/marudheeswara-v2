# Cinematic Edition — Delivery notes

## Design and functionality

- Full-bleed banana-leaf hero; architecture-led heritage narrative; dark
  Tamil hospitality chapter; refined interactive menu and reservation UI.
- Retained the original supplied temple-corridor intro, improved its scroll
  lock and handoff, and made Lenis/GSAP teardown safer. The uploaded archive
  predated the later OpenCode Thinnai edits, which were not available here.
- Preserved lazy 3D thali and canvas-free low/reduced-motion fallback,
  English/Tamil, WhatsApp order builder, real booking and staff workflows.
- Improved staff login and dashboard visual styling. No new npm dependencies.
- Fixed placeholder contact behavior, unavailable cart selections, menu
  tab alignment and reservation availability request race.
- Included prebuilt dist, local-only Windows bootstrap and revised docs.

## Verified on Node.js 24.24.0 (Linux)

- npm run lint: passed; 16 pre-existing warnings in src/three/Offering.jsx.
- npm run build: passed; existing 991.72 kB lazy 3D chunk warning.
- npm run test:api: all 27 passed, zero failures.
- Chromium/Playwright on the built site and API: preloader dismissal,
  menu category and cart addition, completed live test reservation,
  staff JWT login and reservations navigation.
- Desktop 1440 and mobile 390/320; Tamil language fit and mobile navigation
  open/Escape observed. Low-quality reduced-motion pages had no canvases.
  No uncaught page errors in this smoke test.
- Static HTTP server without API: menu loaded, reservation form fell back to
  WhatsApp, no uncaught page errors. English/Tamil dictionary keys match.

## Limits

- No production deployment or Windows execution was performed. The PowerShell
  launcher was prepared for Node 24 on Windows; the underlying install,
  seed, build and server startup were tested on Linux.
- Browser checks used isolated sample data. This is not a load test,
  certification, full accessibility audit or verification of real venue data.
- The uploaded photographs are retained concept placeholders; final owned or
  licensed photography, menu, phone, hours, address, prices and table inventory
  must be client-approved. The WhatsApp placeholder opens recipient selection
  instead of targeting an unverified number.
- Credentials and SQLite data are not bundled. Use the generated local admin
  credentials, or restore your own securely. See README for deployment.

## Skyline and performance follow-up

- Swapped in the user-supplied 641 × 360 skyline without modifying its pixels, adjusted desktop/mobile crops and gradients, and updated the image preload. The source is low-resolution for large displays.
- Rasterized the existing corridor to a 16 KB WebP. Two CSS-only slide panels replace animated SVG lamps, particles, large-scale door zoom and 3D rotation. Deferred WebGL probing until the thali stage approaches the viewport.
- New build and lint passed (same existing 3D warnings). Chromium verified auto-dismiss at about 2.3 seconds, Escape, session behavior, native/Lenis scroll release, no WebGL probe at hero startup, hero image load, and English/Tamil width fit at 1440/390/320. Reduced motion bypass and zero uncaught page errors confirmed. This is not a benchmark on the client’s physical GPU.

## Scroll choreography and staff workflow update

- Rebuilt heritage reading beats and added GSAP scroll-scrubbed photo drift, hero departure, scroll-controlled hospitality reveal with manual/keyboard override, gallery/signature/section/footer arrivals. Deferred below-fold motion initialization until intro exit; retained native mobile touch and reduced motion. No new runtime dependencies.
- Prominent quick-add and per-category dish actions, inventory totals, search/category/status filters, bilingual item creation, image preview, availability, featured dishes, and sample verification. Public menu consumes photos and staff-selected signatures; price visibility remains opt-in. Same-origin API and SQLite schema preserved; optional HTTPS dish images permitted by CSP.
- Verified npm lint/build; 28 backend tests passing (new test checks bilingual category creation, featured/photo exposure, price policy, sample verification, invalid URL). Browser verified automatic preloader exit, scroll slider 82→30 and keyboard Home/ArrowRight, gallery/booking UI, new featured dish from admin appearing in public category/image/signature/cart, actual test reservation, Tamil widths 390/320, quick-add drawer at both mobile sizes, no uncaught page errors. No physical-device FPS benchmark.
- This intermediate version retained the earlier skyline pending the new attachment.

## Final high-resolution skyline and lightweight plate

- Exact 1672 × 941 user-supplied WebP (267,622 bytes) plus 800 × 450 mobile rendition (100,722 bytes); matching responsive preload and viewport crops. Desktop and 320/390px mobile checked visually.
- Gold 4px scroll progress, resize-aware, clamped and updated without React re-rendering. Measured 0 / 0.5 / 1 at beginning / midpoint / end.
- Stage now uses fixed lighting, one-frame reflection environment, lower geometry subdivisions, DPR 1 by default, no post-processing, particles, continuous spin or shadow buffer. Pointer tilt and bowl insertion settle in short 30fps invalidation windows. Default touch and constrained devices get the photographic fallback; explicit high/medium remain available and context loss falls back to the photo.
- Final Node 24 lint passed without warnings; production build passed with the existing >900 kB lazy ThaliStage chunk warning (approximately 983 kB, not loaded at startup). All 28 API tests passed. Chromium with software WebGL verified the plate renders, reacts to pointer and adding a dish, and produced zero additional draw calls after settling and while offscreen. Intro dismissed in about 2.34 seconds after first visible, before any WebGL probe. Mobile used the smaller hero and 0 canvases; reduced motion bypassed the intro and 3D. No uncaught browser page errors. Real client hardware FPS and Windows execution remain unmeasured.

## Offers & Events update

- Added a CSS perspective 3D poster ribbon (transform-only motion, no new
  WebGL). Includes manual navigation, pause, full-poster detail view and
  reduced-motion native rail. English/Tamil layouts and existing nav preserved.
- Added authenticated SQLite-backed banner CRUD, browser-optimized file
  upload, URL support, date scheduling (IST), sort, publish/unpublish, and
  deletion with confirmation. Sample preview banners are clearly labelled.
  Uploaded image bytes are stored in the DB; a one-time marker prevents
  sample reseeding after deletion. No dependency changes.
- Backend regression suite: 30 passed, including banner auth, upload byte
  serving, draft visibility, scheduled filtering, update, deletion, input
  validation and seed persistence. Production Vite build passes, with the
  existing lazy ThaliStage size warning; lint clean.
- Original client content and the previous cinematic hero/preloader/booking
  system are preserved. Real promotions and persistent production database
  hosting must be supplied/configured by the owner.
- Chromium browser smoke test: live carousel motion, pause/resume and manual
  stepping, detail viewer navigation and Escape, file selection and upload
  through the staff UI, public image response, editing, unpublishing and
  permanent deletion. Checked 1440/1280 desktop and 390/320 mobile including
  Tamil and reduced motion; no uncaught page errors or document horizontal
  overflow. No physical-device performance benchmark or deployment performed.

## Guest experience follow-up — 27 December 2026

- Expanded the auto-moving perspective ribbon using the existing transform-only
  animation: special dishes, events, occasions and offers filters; pause,
  navigation and poster details. Staff use their existing image upload and
  scheduling dashboard; example banners remain explicitly labelled.
- Added guest reviews with an attributed Google listing snapshot and four
  District review summaries (including a critical review), bilingual public
  content, 1–5-star submissions and staff moderation/CRUD. External source,
  rating and name are preserved; edits to text are marked as summaries.
- Booking is database-first: pending request plus reference, optional prefilled
  WhatsApp chat, manual Send by the guest and staff confirmation. A retry key
  is bound to a hashed fingerprint and inserted transactionally. Offline and
  uncertain outcomes are no longer presented as saved. The restaurant must set
  its verified WhatsApp number in staff Settings; no message was sent in QA.
- Node 24.24.0: lint passed, 33 API tests passed, production build passed
  (existing lazy 982.94 kB 3D chunk warning). Both language dictionaries
  match (174 entries each).
- Chromium/Playwright: moving carousel and category filtering, poster dialog,
  guest submission pending, admin publishing and adding reviews, live booking
  with a deliberately lost first response and same-request retry, one pending
  reservation in dashboard, same reference in the intercepted WhatsApp URL;
  no horizontal page overflow at 1440/390/320 in EN/TA, no uncaught page
  errors. These are isolated demo tests, not live restaurant transactions.
- Verified Google rating is a dated listing snapshot, not real-time syncing;
  confirm publication rights and Tamil translations with client. Production
  hosting, real venue data and Windows execution still need owner verification.
- Separate reduced-motion static-hosting smoke test: four sourced review
  cards, Google link, explicit unsaved booking notice, zero canvases and no
  uncaught page errors. Inspected desktop/mobile review renders. Existing
  v3 schema migration tested with a staff-edited banner retained.

## Venue-led experience redesign — 27 December 2026

- Actual user-supplied restaurant interior references replace the previous
  skyline-led hero. The Madurai skyline is contextual story imagery. A
  four-part room study explores the existing wall art, ceiling lights,
  tableware and quieter seating, with an accessible full-photo view.
- A coordinated terracotta, dark wood, sage, amber and ivory visual system
  runs through the public experience: new hero and cultural narrative,
  hospitality section, signature dishes before ordering, restyled menus,
  offer/review ribbons, visit and reservation section, and chrome.
- The original database, API routes, staff dashboard and runtime dependencies
  are unchanged. The original lightweight preloader, scroll progress, Lenis,
  GSAP and lazy plate stage are retained.
- Node 24.24.0: lint clean; build passed (existing 982.94 kB lazy ThaliStage
  warning); all 33 API tests passed.
- Chromium/Playwright: visually inspected desktop and mobile screenshots,
  interior details and full-image lightbox, zero horizontal page overflow
  or header overflow at 1440/1280/390/320 in both languages, live menu/cart,
  saved test reservation and matching dashboard reference, no uncaught
  page errors. Reduced-motion/low-quality mode had zero canvases.
  Normal-motion browser test confirmed intro exit, hero entrance, Lenis
  CTA scroll and wheel scrolling with no page errors.
- The source photos are preserved byte-for-byte. The smallest poster is a
  reference only, not stretched across the site. Client approval of image
  rights and final business content is still required. No WhatsApp message
  was sent, no real customer data was used, and physical-device performance,
  Windows startup and production hosting were not tested in this update.
