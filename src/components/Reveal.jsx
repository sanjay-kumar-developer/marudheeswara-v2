import { useEffect, useRef } from 'react'
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/scroll'
import { REVEAL_VARIANTS, MQ } from '../lib/motion'
import { useMotionReady } from '../lib/motionReady'

/**
 * Reveal-on-scroll wrapper with variants. Content is visible by default
 * (progressive enhancement): the animation pulls *from* the hidden state and
 * is skipped entirely under reduced motion.
 *
 *   variant="up"    — rise + fade (default)
 *   variant="mask"  — clip-path inset wipe rising from below
 *   variant="scale" — soft scale-in
 *
 * Lists and cards should use <BatchReveal> (ScrollTrigger.batch) instead.
 */
export default function Reveal({
  children,
  as: Tag = 'div',
  variant = 'up',
  y,
  delay = 0,
  duration = 0.95,
  className = '',
  once = true,
  ...rest
}) {
  const ref = useRef(null)
  const ready = useMotionReady()

  useEffect(() => {
    const el = ref.current
    if (!ready || !el || prefersReducedMotion()) return undefined

    const preset = REVEAL_VARIANTS[variant] ?? REVEAL_VARIANTS.up
    const from = { ...preset.from }
    if (y != null && variant === 'up') from.y = y

    const ctx = gsap.context(() => {
      gsap.from(el, {
        ...from,
        immediateRender: false,
        duration,
        delay,
        ease: 'power3.out',
        clearProps: preset.to.clearProps,
        scrollTrigger: { trigger: el, start: 'top 94%', once },
      })
    }, el)

    return () => ctx.revert()
  }, [variant, y, delay, duration, once, ready])

  return (
    <Tag ref={ref} className={className} {...rest}>
      {children}
    </Tag>
  )
}

/**
 * Staggered batch reveal for lists and cards (menu cards, principles, …).
 * Direct children marked with `data-batch-item` enter together with a
 * stagger via ScrollTrigger.batch. Re-runs when `deps` change (e.g. tab
 * switches that remount the items).
 */
export function BatchReveal({
  children,
  as: Tag = 'div',
  className = '',
  itemSelector = '[data-batch-item]',
  variant = 'up',
  stagger = 0.08,
  duration = 1.0,
  start = 'top 92%',
  once = true,
  deps = [],
}) {
  const ref = useRef(null)
  const ready = useMotionReady()

  useEffect(() => {
    const el = ref.current
    if (!ready || !el || prefersReducedMotion()) return undefined

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray(el.querySelectorAll(itemSelector))
      if (!items.length) return

      const preset = REVEAL_VARIANTS[variant] ?? REVEAL_VARIANTS.up
      // shorten the stagger on mobile (coarse pointers / narrow screens)
      const mobile = !window.matchMedia(MQ.desktop).matches
      const each = mobile ? stagger * 0.6 : stagger


      ScrollTrigger.batch(items, {
        start,
        once,
        onEnter: (batch) => {
          gsap.fromTo(batch, preset.from, {
            ...preset.to,
            duration,
            ease: 'power3.out',
            stagger: each,
            overwrite: true,
            onComplete: () => gsap.set(batch, { clearProps: 'willChange' }),
          })
        },
      })
    }, el)

    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, stagger, duration, start, once, itemSelector, ready, ...deps])

  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  )
}
