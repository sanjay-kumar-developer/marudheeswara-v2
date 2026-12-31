import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useLang } from '../i18n/hooks'
import { gsap, prefersReducedMotion } from '../lib/scroll'
import { useScrollStory, enter } from '../lib/scrollStory'
import { useMotionReady } from '../lib/motionReady'

function hospitalityStory(root, desktop) {
  const copy=root.querySelector('.venue-welcome-copy')
  enter(copy,copy.querySelectorAll('[data-arrive]'),{stagger:.12,duration:.9})
  const image=root.querySelector('.venue-welcome-table')
  enter(image,[image],{y:22,duration:.8})
  if(desktop) {
    gsap.fromTo(image,{y:24},{y:-16,ease:'none',scrollTrigger:{trigger:root,start:'top bottom',end:'bottom top',scrub:.7}})
  }
}
export default function Hospitality() {
  const { t, lang }=useLang()
  const ref=useRef(null)
  const ta=lang==='ta'
  useScrollStory(ref,hospitalityStory,lang)
  return <section id="hospitality" ref={ref} className="venue-welcome" aria-labelledby="venue-welcome-title">
    <div className="venue-wrap venue-welcome-grid">
      <div className="venue-welcome-copy">
        <p className="venue-eyebrow" data-arrive><span className="venue-line"/>{ta?'தமிழ் விருந்தோம்பல்':'The art of Tamil hospitality'}</p>
        <span className="venue-welcome-tamil" lang="ta" data-arrive>{t.hospitality.word}</span>
        <h2 className="venue-display" id="venue-welcome-title" data-arrive>{ta?<>விருந்தினர் அல்ல.<br/><em>நம் குடும்பம்.</em></>:<>Not just a guest,<br/><em>but one of our own.</em></>}</h2>
        <p data-arrive>{ta?'விருந்தோம்பல் என்பது வெறும் உணவு பரிமாறுவது அல்ல. வருபவரை மனதார வரவேற்று, அவருடன் நேரத்தையும் அன்பையும் பகிர்வது.':'At a Tamil table, care often sounds like “Konjam innum?” Just a little more? We call it virundhombal. It’s the extra spoonful of sambar and the time to finish a story before the plates are cleared.'}</p>
        <p className="venue-welcome-last" data-arrive>{ta?'வந்து அமருங்கள். பேசுங்கள். அன்புடன் உண்ணுங்கள்.':'Come in. Take your time. Share something good.'}</p>
      </div>
      <div className="venue-welcome-table">
        <BeforeAfter/>
        <p className="venue-image-note">{ta?'வாழை இலை விருந்தின் விளக்கக் காட்சி.':'An illustration of the banana-leaf tradition.'}</p>
      </div>
    </div>
  </section>
}

function BeforeAfter() {
  const { t } = useLang()
  const s = t.hospitality.slider
  const wrapRef = useRef(null)
  const handleRef = useRef(null)
  const motionReady = useMotionReady()
  const pos = useRef(50)
  const [moved, setMoved] = useState(false)
  const dragging = useRef(false)
  const animRef = useRef(null)

  const writePosition = value => {
    const next = Math.min(100, Math.max(0, value))
    pos.current = next
    const el = wrapRef.current
    if (!el) return
    el.style.setProperty('--serve-position', `${next}%`)
    el.style.setProperty('--before-alpha', next > 10 ? '1' : '0')
    el.style.setProperty('--after-alpha', next < 90 ? '1' : '0')
    handleRef.current?.setAttribute('aria-valuenow', String(Math.round(next)))
  }

  useEffect(() => {
    if (!motionReady || prefersReducedMotion() || !matchMedia('(min-width: 900px) and (pointer: fine)').matches) return undefined
    const el = wrapRef.current
    if (!el) return undefined
    const state = { p: 86 }
    const tween = gsap.fromTo(state, { p: 86 }, {
      p: 24, ease: 'none', immediateRender: false,
      onUpdate: () => {
        const next = Math.min(100, Math.max(0, state.p))
        pos.current = next
        el.style.setProperty('--serve-position', `${next}%`)
        el.style.setProperty('--before-alpha', next > 10 ? '1' : '0')
        el.style.setProperty('--after-alpha', next < 90 ? '1' : '0')
        handleRef.current?.setAttribute('aria-valuenow', String(Math.round(next)))
      },
      scrollTrigger: { trigger: el, start: 'top 90%', end: 'center 42%', scrub: .6 },
    })
    animRef.current = tween
    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [motionReady])

  const takeControl = () => {
    animRef.current?.scrollTrigger?.kill()
    animRef.current?.kill()
    if (!moved) setMoved(true)
  }
  const setFromClientX = clientX => {
    const el = wrapRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    writePosition(((clientX - r.left) / r.width) * 100)
  }
  const onPointerDown = e => {
    dragging.current = true
    takeControl()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setFromClientX(e.clientX)
  }
  const onPointerMove = e => {
    if (dragging.current) setFromClientX(e.clientX)
  }
  const onPointerUp = () => { dragging.current = false }
  const onKey = e => {
    const step = e.shiftKey ? 12 : 4
    let next
    if (e.key === 'ArrowLeft') next = pos.current - step
    else if (e.key === 'ArrowRight') next = pos.current + step
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = 100
    else return
    e.preventDefault()
    takeControl()
    writePosition(next)
  }

  return (
    <figure className="relative">
      <div
        ref={wrapRef}
        className="ba-clip relative h-[46vh] min-h-[300px] touch-none overflow-hidden rounded-3xl border border-brass/30 select-none md:h-[56vh]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {/* BEFORE — the empty leaf */}
        <img
          src="/images/leaf-800.webp"
          srcSet="/images/leaf-800.webp 800w, /images/leaf-1400.webp 1400w"
          sizes="100vw"
          width="800"
          height="1066"
          alt={s.before}
          lang="en"
          loading="lazy"
          decoding="async"
          draggable="false"
          className="img-grade absolute inset-0 h-full w-full object-cover"
        />
        {/* AFTER — the served leaf, revealed from the right */}
        <div
          className="absolute inset-0"
          style={{ clipPath: "inset(0 0 0 var(--serve-position, 50%))" }}
          aria-hidden="true"
        >
          <img
            src="/images/thali-800.webp"
            srcSet="/images/thali-800.webp 800w, /images/thali-1400.webp 1400w"
            sizes="100vw"
            width="800"
            height="530"
            alt=""
            lang="en"
            loading="lazy"
            decoding="async"
            draggable="false"
            className="img-grade absolute inset-0 h-full w-full object-cover"
          />
        </div>
        {/* a warm unifying wash so both photos share one light */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(120% 90% at 50% 30%, rgba(179,110,44,0.16) 0%, rgba(20,12,8,0.1) 62%, rgba(20,12,8,0.42) 100%)',
          }}
          aria-hidden="true"
        />

        {/* corner tags — short on small screens so they never collide */}
        <span
          className="absolute top-4 left-4 rounded-full bg-night/70 px-3.5 py-1.5 text-[10px] font-bold tracking-[0.2em] text-jasmine uppercase backdrop-blur-sm transition-opacity duration-500"
          style={{ opacity: "var(--before-alpha, 1)" }}
        >
          {s.beforeTag}
          <span className="hidden sm:inline"> · {s.before}</span>
        </span>
        <span
          className="absolute top-4 right-4 rounded-full bg-kumkum/85 px-3.5 py-1.5 text-[10px] font-bold tracking-[0.2em] text-jasmine uppercase backdrop-blur-sm transition-opacity duration-500"
          style={{ opacity: "var(--after-alpha, 1)" }}
        >
          {s.afterTag}
          <span className="hidden sm:inline"> · {s.after}</span>
        </span>

        {/* the handle */}
        <div className="absolute inset-y-0 z-[2]" style={{ left: "var(--serve-position, 50%)" }} aria-hidden="true">
          <span className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 rounded-full bg-jasmine shadow-[0_0_22px_rgba(0,0,0,0.55),0_0_12px_rgba(227,162,26,0.35)]" />
        </div>
        <button
          ref={handleRef}
          type="button"
          role="slider"
          aria-label={s.label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={50}
          aria-valuetext={`${s.before} → ${s.after}`}
          onKeyDown={onKey}
          className="ba-handle absolute top-1/2 z-[3] flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center gap-0.5 rounded-full border-2 border-jasmine/85 bg-night/90 text-jasmine shadow-[0_12px_36px_-10px_rgba(0,0,0,0.8),0_0_26px_rgba(227,162,26,0.25)] backdrop-blur-sm transition-[border-color,transform,box-shadow] duration-300 hover:border-turmeric focus-visible:border-turmeric active:scale-95"
          style={{ left: "var(--serve-position, 50%)" }}
        >
          <ChevronLeft size={15} aria-hidden="true" />
          <ChevronRight size={15} aria-hidden="true" />
        </button>

        {/* hint chip — fades after the first interaction */}
        <span
          className="pointer-events-none absolute bottom-4 left-1/2 z-[2] -translate-x-1/2 rounded-full bg-night/70 px-4 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-sand uppercase backdrop-blur-sm transition-opacity duration-700"
          style={{ opacity: moved ? 0 : 1 }}
        >
          {s.hint}
        </span>
      </div>
      <figcaption className="mt-4 flex items-baseline justify-between gap-4">
        <span className="text-eyebrow text-sand/85">{s.title}</span>
        <span className="text-[11px] tracking-[0.14em] text-sand/65 uppercase" aria-hidden="true">
          {s.beforeTag} → {s.afterTag}
        </span>
      </figcaption>
    </figure>
  )
}
