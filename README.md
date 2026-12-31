> Current public design and demo details are in [DINING-ROOM.md](DINING-ROOM.md).

# Marudheeswara — Cinematic Edition

A concept website for the pure vegetarian restaurant in Iyer Bungalow,
Madurai, with a bilingual editorial journey and a working reservation/menu
management system. Built on the supplied React 19 + Vite 8 + Tailwind 4 +
GSAP/Lenis + R3F project and Express / Node 24 SQLite backend.

## Experience design — venue-led edition

The public journey now begins inside the restaurant instead of a generic
heritage destination. The supplied dining-room photographs inform the warm
wood, terracotta, muted green, brass and ivory palette. The story moves
from Madurai's skyline to the actual interior, with an interactive room study
(art, light, tableware, quiet corner), Tamil hospitality, signature dishes,
menu, offers, guest memories and reservations. No new runtime dependencies.

The preloader, scroll progress, native touch/Lenis scrolling, lazy food 3D,
English/Tamil, DB-first booking and admin features remain intact.

## Run it

Windows: see [WINDOWS-STARTUP.md](WINDOWS-STARTUP.md). In the extracted root:

```powershell
powershell -ExecutionPolicy Bypass -File .\START-DEMO.ps1
```

This serves the included production frontend and API at localhost:4000.
The staff panel is at /admin. The script creates a local-only secret and
password on first use, then seeds illustrative data without overwriting edits.

Manual development (Node 24; both npm projects):
```
npm ci
npm --prefix server ci
npm run seed
npm run dev:all
```
Configure `server/.env` from its example first. Vite runs on :3000 and
proxies the API on :4000. `npm run dev` is frontend-only. Build and start
with `npm run build` then `npm start`.

## Verification
```
npm run lint
npm run build
npm run test:api
```
See FINAL-REPORT.md for this edition's test results and limits.
Use `?q=low` for the food-image fallback instead of WebGL. Reduced motion
bypasses cinematic intro/scroll effects. The temple intro appears once per
session; `?preloader=1` explicitly replays it and `?preloader=0` bypasses it. The lightweight entrance uses a static corridor image and CSS-only sliding panels (about 2.25 seconds).

## Production replacement checklist

- Get client approval of brand spelling (including Tamil), copy and contact
  details. Configure actual WhatsApp, phone, address and directions in staff
  settings; the static fallback uses `src/data/site.js` and
  `VITE_DEMO_WHATSAPP`. No verified number is bundled.
- Actual dishes, prices, availability, service hours, booking limits and
  table capacity must replace sample data in the staff panel.
- The supplied venue images are used as restaurant references; obtain the owner's publication approval. Other food and illustrative images remain demo assets.
  Replace unapproved imagery with owned/licensed photography and update
  `src/data/image-credits.md`. Temple-intro imagery remains architecture/light only.
- For real reservations deploy a single Node 24 service with a persistent
  SQLite disk, HTTPS, `NODE_ENV=production`, a strong JWT secret and a new
  administrator password or bcrypt hash. Omit local-only HOST or set it as
  required by the host. Do not deploy demo credentials or local data.
- Configure the real canonical URL, OG URL and sitemap after domain approval.
- Static hosting (`dist/`, e.g. Netlify) is visual/WhatsApp fallback only;
  it does not provide the API or a functional admin dashboard.

The public site and admin share an origin but are distinct React entrypoints.
See [server/README.md](server/README.md) for detailed API and deployment notes.

## Scroll choreography and staff menu

- ScrollTrigger animates the hero exit, city/venue scenes, hospitality, signature plates and section arrivals. The leaf image is tied to scroll until the guest drags or uses arrow keys. Desktop uses photo drift; mobile keeps native touch scrolling and lighter reveals. Reduced motion bypasses scroll choreography. Below-fold motion is initialized only after the lightweight intro exits.
- Staff: open /admin and choose **Add dish** in the top bar, **Add new dish** on Menu management, or **Add to [category]**. Enter bilingual names, description, price, era, photo path/HTTPS link and featured/availability flags. The real menu supports search, category/status filtering and sample verification. The public menu refreshes on focus or once per minute while visible; a reload refreshes immediately. Prices remain hidden until enabled in staff settings.
- The supplied 1360 × 1020 dining-room WebP (~218 KiB) is now the hero and matching preload. The supplied 1672 × 941 skyline appears in the Madurai story; its 800 × 450 variant remains available.
- The brass reading-progress strip is fixed above the nav. The thali now renders only during brief pointer/selection settling, at up to 30 requested frames per second; it is static on touch, reduced-motion, low-memory or unsupported devices. Force `?q=medium` or `?q=high` for 3D testing; context loss falls back to the photo.

## Offers & Events — 3D marquee

The *What's on* section appears between menu and booking. The continuously
moving CSS 3D ribbon uses depth/rotation transforms (no WebGL); it pauses
offscreen, on hover, on a background tab, and during the poster detail view.
Use the pause and previous/next controls; reduced motion uses a native rail.

Staff: open `/admin` → **Offers & Events** → **Add banner**. Choose a photo
from the device (JPEG/PNG/WebP, max 15 MB; resized to at most 1400 px and
compressed to at most 1 MB), or provide a local image path or HTTPS URL.
Add English and optional Tamil text, category, start/end dates (inclusive IST),
and display order (lower first). Publish when approved; otherwise save as a
draft. Use the switch to unpublish or delete to permanently remove. Clicking a
public banner or the expand control displays its full poster and description.

Uploaded pictures are kept as SQLite BLOBs, not external filesystem uploads,
so preserve/back up the SQLite DB on a persistent disk in production.
The automatic schema creation adds the promotions table without deleting any
existing bookings. `npm run seed` inserts labelled example banners once;
deleting all real or sample banners hides the section, and the seed will not
resurrect them. On frontend-only hosting the clearly labelled sample preview
works, but staff editing requires the same-origin Express API. Public data
refreshes on focus and once per minute while the page is visible.

## Booking → staff dashboard → WhatsApp

The website saves a pending reservation in SQLite first and immediately shows
its unique MRD reference. If the restaurant has configured a verified WhatsApp
number in **Settings**, the same reference and booking details open in a
prefilled WhatsApp chat. Guests must press Send themselves; staff confirm the
reservation in the existing dashboard. The staff reservations and overview
screens refresh every 30 seconds and on focus. Guests can track their booking
using its reference and the last four phone digits.

The submission carries a request ID; if a response is lost, retrying the
same details in that form recovers the same booking instead of creating
another. A failed live request never silently becomes an offline success.
On a static-only demo, WhatsApp requests are explicitly **not saved** and
use a configured contact only. Never use the placeholder phone number.

## Guest reviews and special announcements

The curved marquee now has filters for special dishes, events, occasions and
food offers. Staff can upload, schedule, publish, edit and remove each banner.
The included photos and announcements remain labelled sample previews.

The new bilingual **Guest reviews** section displays five-star ratings,
a dated Google listing rating snapshot (not a live integration), and four
attributed summaries of public District reviews. The summaries preserve their
source and star rating, including critical feedback; no invented testimonials.
See `src/data/reviews.js` for links and snapshot metadata. Review cards from
the website are a separate, moderated collection, not Google reviews.

Visitors can submit feedback; it stays pending until approved. Staff use
**/admin → Guest reviews** to create, edit, publish, hide or delete feedback.
Existing external and website reviews preserve the original reviewer/source/
rating; edits to review text are disclosed as summaries. Staff can correct
directly collected feedback and add genuine externally sourced feedback.
Only published reviews appear publicly. Verify permission and source accuracy
before launch. With no backend, the website shows the sourced read-only
preview and a Google link. Live review deletion persists across seed runs.
