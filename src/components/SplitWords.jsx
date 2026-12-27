import { Fragment, useEffect, useRef, useState } from 'react'
import { gsap, prefersReducedMotion } from '../lib/scroll'
import { useMotionReady } from '../lib/motionReady'

/**
 * Word-mask split text. Words rise from behind an overflow-hidden mask.
 * Splits on spaces only — safe for Tamil (which separates words with spaces)
 * and never breaks combining marks inside a word.
 *
 * `when={false}` keeps the words hidden below the mask (used by the Hero to
 * hold its entrance until the preloader curtain starts opening); flipping it
 * to true releases the rise.
 *
 * <SplitWords text="Served with" /> <SplitWords text="care." em />
 */
export default function SplitWords({ text, em = false, className = '', delay = 0, onScroll = false, when = true, as: Tag = 'span' }) {
  const ref = useRef(null)
  const motionReady = useMotionReady()
  /* reduced-motion is read once at mount (it can't meaningfully change
     mid-animation; the OS toggle still resets on the next mount) */
  const [reducedOnce] = useState(() => prefersReducedMotion())
  const [tweened, setTweened] = useState(false)

  /* derived — no synchronous setState inside the effect (v6 A5):
     reduced motion → ready immediately; held (when=false) → not ready;
     scroll-triggered → ready as soon as the words are staged */
  const ready = reducedOnce || (!when ? false : onScroll ? true : tweened)

  useEffect(() => {
    const el = ref.current
    if (!el || (onScroll && !motionReady)) return undefined
    if (reducedOnce) return undefined

    const words = el.querySelectorAll('.word-inner')

    if (!when) {
      // hold the words below the mask until released
      gsap.set(words, { yPercent: 112 })
      return undefined
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        words,
        { yPercent: 112 },
        {
          yPercent: 0,
          duration: 1.05,
          delay,
          ease: 'power4.out',
          stagger: 0.055,
          ...(onScroll
            ? { immediateRender: false, scrollTrigger: { trigger: el, start: 'top 88%', once: true } }
            : {}),
          onComplete: onScroll ? undefined : () => setTweened(true),
        },
      )
    }, el)

    return () => ctx.revert()
  }, [text, delay, onScroll, when, reducedOnce, motionReady])

  const words = String(text).split(' ')

  return (
    <Tag ref={ref} className={`${em ? 'italic ' : ''}${className}`} style={em ? { color: 'var(--color-turmeric)' } : undefined}>
      {words.map((w, i) => (
        <Fragment key={`${w}-${i}`}>
          {/* the space lives OUTSIDE the mask — a trailing space inside an
              inline-block collapses, which merged words together */}
          <span className="word-mask">
            <span className={`word-inner${ready ? ' will-change-auto' : ' will-change-transform'}`}>{w}</span>
          </span>
          {i < words.length - 1 ? ' ' : ''}
        </Fragment>
      ))}
    </Tag>
  )
}
