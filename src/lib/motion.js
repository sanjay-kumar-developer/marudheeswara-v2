/**
 * motion.js — central motion helpers for the premium motion layer.
 *
 * Everything is built on the existing Lenis + GSAP ScrollTrigger wiring in
 * ./scroll.js (untouched). This module adds:
 *
 *   MQ                 — shared matchMedia conditions (desktop / mobile / reduced)
 *   velocity tap       — Lenis scroll velocity exported for other effects
 *   addMotionUpdater   — one shared gsap.ticker callback for velocity-driven
 *                        effects (marquee rows, velocity skew)
 *   marquee engine     — registerMarqueeRow() drives all infinite marquee
 *                        tracks (xPercent-style px translation, opposite
 *                        directions, velocity-reactive, eased direction flip)
 *   refreshAfterAssets — ScrollTrigger.refresh() after fonts and images load
 *
 * Rules honoured everywhere: animate transform / opacity / clip-path only;
 * will-change only while animating; reduced motion = fully static content.
 */
import { gsap, ScrollTrigger, getLenis, prefersReducedMotion } from './scroll'

/* ------------------------------------------------------------------ */
/*  Shared media conditions                                            */
/* ------------------------------------------------------------------ */
export const MQ = {
  desktop: '(min-width: 1024px) and (pointer: fine)',
  mobile: '(max-width: 1023px), (min-width: 1024px) and (pointer: coarse)',
  reduced: '(prefers-reduced-motion: reduce)',
}

/** True on desktop-width pages with a fine pointer (mouse-driven layouts). */
export function isDesktopFine() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia(MQ.desktop).matches &&
    !prefersReducedMotion()
  )
}

/* ------------------------------------------------------------------ */
/*  Lenis velocity tap                                                 */
/* ------------------------------------------------------------------ */
let velocity = 0
let lastVelEvent = 0
let tapped = null

function ensureVelocityTap() {
  const lenis = getLenis()
  if (!lenis || tapped === lenis) return
  tapped = lenis
  lenis.on('scroll', (e) => {
    velocity = Number(e?.velocity) || 0
    lastVelEvent = performance.now()
  })
}

/** Current Lenis scroll velocity (px/frame; negative = scrolling up). */
export function getVelocity() {
  return velocity
}

/* ------------------------------------------------------------------ */
/*  Shared ticker — one rAF for all velocity-driven effects            */
/* ------------------------------------------------------------------ */
const updaters = new Set()
let tickerOn = false
const marqueeRows = new Set()

function tick(time, deltaTimeMs) {
  const now = performance.now()
  // When Lenis stops emitting (scroll settled), ease velocity back to 0 so
  // velocity-driven effects always come to rest.
  if (now - lastVelEvent > 120) velocity *= 0.86
  if (Math.abs(velocity) < 0.02) velocity = 0

  const dt = Math.min(deltaTimeMs, 50) // never jump on tab-switch spikes

  for (const fn of updaters) fn(dt, velocity)

  for (const row of marqueeRows) {
    if (!row.active || row.half <= 0) continue
    // Butter: scroll velocity nudges SPEED only — the direction never flips
    // (a reversing marquee reads as broken). Boost is capped low and heavily
    // eased so the row quickens gracefully and glides back to rest.
    const boost = Math.min(1 + Math.abs(velocity) * 0.03, 2.5)
    const targetSpeed = row.baseSpeed * row.factor * boost
    const lerpSpd = Math.min(1, (dt / 1000) * 2.2)
    row.curSpeed += (targetSpeed - row.curSpeed) * lerpSpd
    row.pos += row.curSpeed * row.dir * (dt / 1000)
    // Wrap into (-half, 0] — the track holds two identical halves, so the
    // wrap is seamless in both directions.
    const x = -(((row.pos % row.half) + row.half) % row.half)
    row.el.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`
  }
}

function ensureTicker() {
  if (tickerOn) return
  tickerOn = true
  gsap.ticker.add(tick)
}

/**
 * Register a per-frame updater: fn(deltaTimeMs, velocity).
 * Returns an unregister function. Never fires under reduced motion.
 */
export function addMotionUpdater(fn) {
  if (prefersReducedMotion()) return () => {}
  updaters.add(fn)
  ensureTicker()
  ensureVelocityTap()
  return () => updaters.delete(fn)
}

/* ------------------------------------------------------------------ */
/*  Marquee engine                                                     */
/* ------------------------------------------------------------------ */
/**
 * Register a marquee track for the shared infinite loop.
 *   el          — the translating track (width: max-content, 2 identical halves)
 *   baseDir     — +1 (moves left) or -1 (moves right)
 *   baseSpeed   — px per second at rest
 *   startOffset — 0..1 fraction of the loop to offset the start position, so
 *                 sibling marquees with identical content never mirror each
 *                 other pixel-for-pixel.
 * The component supplies `factor` (hover slow-down) and flips `active`
 * (off-screen pause) on the returned handle.
 */
export function registerMarqueeRow({ el, baseDir, baseSpeed, startOffset = 0 }) {
  if (prefersReducedMotion()) return { set active(_) {}, set factor(_) {}, destroy() {} }
  ensureTicker()
  ensureVelocityTap()
  const row = {
    el,
    baseDir,
    baseSpeed,
    factor: 1,
    active: true,
    pos: 0,
    half: 0,
    dir: baseDir,
    curSpeed: baseSpeed,
  }
  const measure = () => {
    row.half = Math.max(1, el.scrollWidth / 2)
    if (!row.offsetApplied) {
      row.offsetApplied = true
      row.pos = row.half * startOffset * row.dir
    }
  }
  measure()
  const ro = new ResizeObserver(measure)
  ro.observe(el)
  marqueeRows.add(row)
  return {
    set active(v) {
      row.active = v
    },
    set factor(v) {
      row.factor = v
    },
    get active() {
      return row.active
    },
    get factor() {
      return row.factor
    },
    destroy() {
      marqueeRows.delete(row)
      ro.disconnect()
    },
  }
}

/* ------------------------------------------------------------------ */
/*  Asset-driven refresh                                               */
/* ------------------------------------------------------------------ */
let refreshed = false
export function refreshAfterAssets() {
  if (refreshed) return
  refreshed = true
  // fonts.ready is also handled in scroll.js — a second refresh is cheap and
  // guarantees triggers laid out after late font swaps stay accurate.
  if (document.fonts?.ready) document.fonts.ready.then(() => ScrollTrigger.refresh())
  const once = () => requestAnimationFrame(() => ScrollTrigger.refresh())
  if (document.readyState === 'complete') once()
  else window.addEventListener('load', once, { once: true })
}

/* ------------------------------------------------------------------ */
/*  Reveal variant presets (shared by Reveal / BatchReveal)            */
/* ------------------------------------------------------------------ */
export const REVEAL_VARIANTS = {
  up: {
    from: { y: 28, autoAlpha: 0 },
    to: { y: 0, autoAlpha: 1, clearProps: 'transform,opacity,visibility' },
  },
  mask: {
    from: { clipPath: 'inset(100% 0% 0% 0%)', y: 22, autoAlpha: 0 },
    to: { clipPath: 'inset(0% 0% 0% 0%)', y: 0, autoAlpha: 1, clearProps: 'clip-path,transform,opacity,visibility' },
  },
  scale: {
    from: { scale: 0.93, autoAlpha: 0 },
    to: { scale: 1, autoAlpha: 1, clearProps: 'transform,opacity,visibility' },
  },
}

export { gsap, ScrollTrigger }
