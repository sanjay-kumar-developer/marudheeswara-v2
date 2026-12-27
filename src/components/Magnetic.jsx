import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/scroll'
import { useMediaQuery } from '../hooks/useMedia'

/**
 * Magnetic wrapper (desktop / fine pointers only): the child drifts toward the
 * pointer and springs back. Wrap any button: <Magnetic><button…/></Magnetic>
 */
export default function Magnetic({ children, strength = 14, className = '' }) {
  const ref = useRef(null)
  const fine = useMediaQuery('(pointer: fine)')

  useEffect(() => {
    const el = ref.current
    if (!el || !fine || prefersReducedMotion()) return undefined

    const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' })

    const onMove = (e) => {
      const r = el.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      xTo((dx / r.width) * strength * 2)
      yTo((dy / r.height) * strength * 2)
    }
    const onLeave = () => {
      xTo(0)
      yTo(0)
    }

    el.addEventListener('mousemove', onMove)
    el.addEventListener('mouseleave', onLeave)
    return () => {
      el.removeEventListener('mousemove', onMove)
      el.removeEventListener('mouseleave', onLeave)
      gsap.killTweensOf(el)
    }
  }, [fine, strength])

  return (
    <span ref={ref} className={`inline-block ${className}`}>
      {children}
    </span>
  )
}
