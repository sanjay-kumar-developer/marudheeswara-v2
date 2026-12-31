import { useEffect } from 'react'
import { gsap } from './scroll'
import { useMotionReady } from './motionReady'

// Live breakpoint and reduced-motion changes revert their own scoped GSAP
// context. All content stays readable before JS runs and after cleanup.
export function useScrollStory(ref, build, revision = '') {
  const ready = useMotionReady()
  useEffect(() => {
    if (!ready || !ref.current) return undefined
    const mm = gsap.matchMedia(ref.current)
    mm.add({
      animate: '(prefers-reduced-motion: no-preference)',
      desktop: '(min-width: 900px) and (pointer: fine)',
      wide: '(min-width: 768px)',
    }, context => {
      if (!context.conditions.animate) return
      return build(ref.current, context.conditions.desktop)
    })
    return () => mm.revert()
    // Build callbacks are module scoped; revision is the layout/content key.
  }, [ref, build, revision, ready])
}

// One-time arrival; do not hide content before its trigger fires.
export function enter(el, targets, { y = 26, stagger = .09, duration = .8, start = 'top 90%' } = {}) {
  const nodes = typeof targets === 'string' ? [...el.querySelectorAll(targets)] : Array.from(targets ?? []).filter(Boolean)
  if (!nodes.length) return
  gsap.fromTo(nodes, { y, opacity: .25 }, {
    y: 0, opacity: 1, duration, stagger, ease: 'power3.out', immediateRender: false,
    clearProps: 'transform,opacity',
    scrollTrigger: { trigger: el, start, once: true },
  })
}

// Scrub only transform properties on photographs, not document geometry.
export function photoDrift(img, desktop, distance = 5) {
  if (!img || !desktop) return
  gsap.fromTo(img, { yPercent: -distance, scale: 1.13 }, {
    yPercent: distance, scale: 1.13, ease: 'none',
    scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: .7 },
  })
}
