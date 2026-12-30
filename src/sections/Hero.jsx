import { useLayoutEffect, useRef } from 'react'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { site } from '../data/site'
import { useLang } from '../i18n/hooks'
import { gsap, scrollToTarget } from '../lib/scroll'

export default function Hero({ ready }) {
  const { lang } = useLang()
  const root = useRef(null)
  const ta = lang === 'ta'
  useLayoutEffect(() => {
    if (!ready) return
    const mm = gsap.matchMedia(root.current)
    mm.add({
      animate: '(prefers-reduced-motion: no-preference)',
      desktop: '(min-width: 900px) and (pointer: fine)',
    }, ({ conditions }) => {
      if (!conditions.animate) return
      const ctx = gsap.context(() => {
        gsap.fromTo('[data-hero-line]', { y: 24, opacity: .2 }, { y: 0, opacity: 1, duration: .85, stagger: .1, ease: 'power3.out', clearProps: 'transform,opacity' })
        if (!conditions.desktop) return
        const tl = gsap.timeline({ scrollTrigger: {
          trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: .55,
        } })
        tl.fromTo('.sangam-city img', { scale: 1 }, { scale: 1.12, duration: 1, ease: 'none' }, 0)
          .to('.sangam-room', { opacity: 1, duration: .65, ease: 'none' }, .25)
          .fromTo('.sangam-room img', { scale: 1.07 }, { scale: 1, duration: .75, ease: 'none' }, .25)
          .to('.sangam-city-caption', { opacity: 0, duration: .2 }, .25)
          .to('.sangam-room-caption', { opacity: 1, duration: .25 }, .65)
      }, root)
      return () => ctx.revert()
    })
    return () => mm.revert()
  }, [ready])
  const jump = (e, id) => { e.preventDefault(); scrollToTarget(id) }
  return (
    <section id="hero" className="sangam-hero" ref={root} aria-label={site.name.en}>
      <div className="sangam-stage">
        <div className="sangam-city sangam-media">
          <img src="/images/hero-madurai.webp" srcSet="/images/hero-madurai-800.webp 800w, /images/hero-madurai.webp 1672w" sizes="100vw" width="1672" height="941" alt={ta ? 'மதுரையின் இரவுநேர நகரக் காட்சி' : 'The illuminated Madurai skyline at dusk'} fetchPriority="high" decoding="async" />
        </div>
        <div className="sangam-room sangam-media" aria-hidden="true">
          <img src="/images/venue/dining-hall.webp" width="1360" height="1020" alt="" decoding="async" />
        </div>
        <div className="sangam-shade" aria-hidden="true" />
        <div className="sangam-hero-inner venue-wrap">
          <div className="sangam-hero-copy">
            <p className="sangam-place" data-hero-line><span className="venue-dot"/>{ta ? 'ஐயர் பங்களா, மதுரை · தூய சைவம்' : 'Iyer Bungalow, Madurai · Pure vegetarian'}</p>
            <h1 className="sangam-title" data-hero-line>{ta ? <>மதுரையின்<br/><em>மரபும் மணமும்.</em></> : <>Madurai,<br/><em>in every moment.</em></>}</h1>
            <p className="sangam-tagline" data-hero-line>A Sangam of Flavours</p>
            <p className="sangam-intro" data-hero-line>{ta ? 'மதுரையின் கலை, மரபு, விருந்தோம்பல் இணையும் ஓர் உணவு அனுபவம். மருதீஸ்வராவிற்கு அன்புடன் வரவேற்கிறோம்.' : 'Marudheeswara brings the art, heritage and warmth of Madurai together in a refined vegetarian dining experience.'}</p>
            <div className="venue-hero-actions" data-hero-line>
              <a href="#soil" onClick={e => jump(e, '#soil')} className="venue-primary">{ta ? 'அனுபவத்தை அறிய' : 'Discover our story'}<ArrowDown size={17}/></a>
              <a href="#reserve" onClick={e => jump(e, '#reserve')} className="venue-text-link">{ta ? 'மேசை முன்பதிவு' : 'Reserve a table'}<ArrowUpRight size={16}/></a>
            </div>
          </div>
        </div>
        <div className="sangam-hero-bottom">
          <a href="#soil" onClick={e => jump(e, '#soil')} className="venue-scroll-cue"><ArrowDown size={15}/>{ta ? 'தொடர்ந்து பார்க்க' : 'Scroll to enter'}</a>
          <div className="sangam-captions"><span className="sangam-city-caption">{ta ? 'மதுரை · நகரத்தின் ஒளி' : 'Madurai · City of heritage'}</span><span className="sangam-room-caption">{ta ? 'மருதீஸ்வரா · உணவுக்கூடம்' : 'Inside Marudheeswara'}</span></div>
        </div>
      </div>
    </section>
  )
}
