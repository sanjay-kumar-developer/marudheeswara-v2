import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/scroll'

/**
 * Scroll-scrubbed text: words light up one by one (opacity 0.15 → 1) as the
 * visitor scrolls through the block. Split by WORD at spaces only — Tamil
 * safe, never by character. The full text stays accessible via aria-label.
 *
 * <ScrubText text={t.about.body1} />
 */
export default function ScrubText({ text, className = '', as: Tag = 'p' }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return undefined

    const words = el.querySelectorAll('.scrub-word')
    if (!words.length) return undefined

    const ctx = gsap.context(() => {
      gsap.fromTo(
        words,
        { opacity: 0.15 },
        {
          opacity: 1,
          ease: 'none',
          duration: 0.6,
          stagger: 0.35,
          scrollTrigger: {
            trigger: el,
            start: 'top 80%',
            end: 'bottom 45%',
            scrub: true,
          },
        },
      )
    }, el)

    return () => ctx.revert()
  }, [text])

  const words = String(text).split(' ')

  return (
    <Tag ref={ref} className={className} aria-label={text}>
      <span aria-hidden="true">
        {words.map((w, i) => (
          <span key={`${w}-${i}`} className="scrub-word">
            {w}
            {i < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </span>
    </Tag>
  )
}
