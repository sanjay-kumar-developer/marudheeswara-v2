import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/scroll'
import { MQ } from '../lib/motion'

/**
 * Leaf-masked image with a mask-grow reveal (0.94 → 1), a counter-scaling
 * inner image (1.25 → 1.18) and a scrubbed inner parallax (yPercent -8 → +8;
 * halved on mobile). The leaf mask on the wrapper is never touched — only
 * the wrapper scale and the inner image transform.
 */
export default function LeafImage({
  image,
  className = '',
  imgClassName = '',
  priority = false,
  sizes = '(min-width: 1024px) 45vw, 92vw',
  reveal = true,
  rotate = true,
}) {
  const wrapRef = useRef(null)
  const imgRef = useRef(null)

  useEffect(() => {
    if (!reveal || prefersReducedMotion()) return undefined
    const wrap = wrapRef.current
    const img = imgRef.current
    if (!wrap || !img) return undefined

    const ctx = gsap.context(() => {
      /* reveal: wrapper mask-grow + inner counter-zoom (keeps 18% overflow
         so the parallax travel never exposes an edge) */
      gsap.fromTo(
        wrap,
        { scale: 0.94, autoAlpha: 0 },
        {
          scale: 1,
          autoAlpha: 1,
          duration: 1.2,
          ease: 'power3.out',
          scrollTrigger: { trigger: wrap, start: 'top 86%', once: true },
        },
      )
      gsap.fromTo(
        img,
        { scale: 1.25 },
        {
          scale: 1.18,
          duration: 1.5,
          ease: 'power3.out',
          scrollTrigger: { trigger: wrap, start: 'top 86%', once: true },
        },
      )

      /* scrubbed inner parallax — amplitude halves on mobile */
      const mm = gsap.matchMedia()
      mm.add({ desktop: MQ.desktop, mobile: MQ.mobile }, (mctx) => {
        const amp = mctx.conditions.desktop ? 8 : 4
        gsap.fromTo(
          img,
          { yPercent: -amp },
          {
            yPercent: amp,
            ease: 'none',
            scrollTrigger: {
              trigger: wrap,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
              onToggle: (self) => {
                img.style.willChange = self.isActive ? 'transform' : ''
              },
            },
          },
        )
      })
    }, wrap)

    return () => ctx.revert()
  }, [reveal])

  return (
    <figure
      ref={wrapRef}
      className={`leaf-mask relative overflow-hidden ${rotate ? '-rotate-2' : ''} ${className}`}
      style={{ visibility: reveal && !prefersReducedMotion ? undefined : 'visible' }}
    >
      <img
        ref={imgRef}
        src={image.src2}
        srcSet={`${image.src} 800w, ${image.src2} 1400w`}
        sizes={sizes}
        width={image.w}
        height={image.h}
        alt={image.alt?.en || ''}
        lang="en"
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        draggable="false"
        className={`img-grade h-full w-full object-cover select-none ${imgClassName}`}
      />
    </figure>
  )
}
