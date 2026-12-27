/**
 * Lenis + GSAP ScrollTrigger wiring (single instance, app-lifetime).
 * Sync pattern per Lenis docs:
 *   lenis.on('scroll', ScrollTrigger.update)
 *   gsap.ticker.add((t) => lenis.raf(t * 1000))
 *   gsap.ticker.lagSmoothing(0)
 */
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

let lenis = null
let inited = false
let rafCallback = null
let unsubscribe = null

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function getLenis() {
  return lenis
}

export function initScroll() {
  if (inited) return lenis
  inited = true

  const reduced = prefersReducedMotion()
  if (reduced) return null
  lenis = new Lenis({
    // 0.08 lerp = the "buttery" float: close enough to track the wheel without
    // lag, far enough to glide. (0.1 felt urgent; 0.07 starts to drag.)
    autoRaf: false,
    lerp: 0.085,
    smoothWheel: !reduced, // native feel when reduced motion is set
    syncTouch: false, // touch stays native everywhere
    wheelMultiplier: 1,
    touchMultiplier: 1.4,
  })

  unsubscribe = lenis.on('scroll', ScrollTrigger.update)
  rafCallback = (time) => lenis?.raf(time * 1000)
  gsap.ticker.add(rafCallback)
  gsap.ticker.lagSmoothing(0)

  // Refresh triggers once webfonts settle (layout heights shift)
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh())
  }

  return lenis
}

export function destroyScroll() {
  if (rafCallback) gsap.ticker.remove(rafCallback)
  if (typeof unsubscribe === 'function') unsubscribe()
  lenis?.destroy()
  lenis = null
  rafCallback = null
  unsubscribe = null
  inited = false
}

/** Smooth-scroll to an anchor with header offset. Falls back to native jump. */
export function scrollToTarget(target, { offset = -84 } = {}) {
  const el = typeof target === 'string' ? document.querySelector(target) : target
  if (!el) return
  if (lenis && !prefersReducedMotion()) {
    lenis.scrollTo(el, { offset, duration: 1.35 })
  } else {
    const y = el.getBoundingClientRect().top + window.scrollY + offset
    window.scrollTo({ top: y, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
}

export { gsap, ScrollTrigger }
