import { useLayoutEffect, useRef } from 'react'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { site } from '../data/site'
import { useLang } from '../i18n/hooks'
import { gsap, prefersReducedMotion, scrollToTarget } from '../lib/scroll'

export default function Hero({ ready }) {
  const { lang } = useLang()
  const root = useRef(null)
  const photo = useRef(null)
  const ta = lang === 'ta'
  useLayoutEffect(() => {
    if (!ready || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.fromTo(photo.current,{scale:1.045},{scale:1,duration:1.8,ease:'power3.out'})
      gsap.fromTo('[data-hero-line]',{yPercent:32,opacity:0},{yPercent:0,opacity:1,duration:.95,stagger:.13,ease:'power3.out'})
      gsap.fromTo('[data-hero-detail]',{y:12,opacity:0},{y:0,opacity:1,duration:.8,delay:.18,stagger:.08,ease:'power3.out'})
      if (matchMedia('(min-width: 900px) and (pointer: fine)').matches) {
        gsap.to(photo.current,{scale:1.085,yPercent:3,ease:'none',scrollTrigger:{trigger:root.current,start:'top top',end:'bottom top',scrub:.8}})
      }
    },root)
    return () => ctx.revert()
  },[ready,lang])
  const jump = (e,id) => {e.preventDefault();scrollToTarget(id)}
  return (
    <section id="hero" className="venue-hero" data-ready={ready} ref={root} aria-label={site.name.en}>
      <div className="venue-hero-photo">
        <img ref={photo} src="/images/venue/dining-hall.webp" width="1360" height="1020" fetchPriority="high" decoding="async" alt={ta?'மருதீஸ்வராவின் கலை நிறைந்த உணவுக்கூடம்':'Inside Marudheeswara — a chandelier-lit dining room with heritage murals and sage-green chairs'} />
      </div>
      <div className="venue-hero-wash" aria-hidden="true"/>
      <div className="venue-hero-frame" aria-hidden="true"/>
      <div className="venue-hero-inner">
        <div className="venue-hero-copy">
          <p className="venue-eyebrow venue-hero-eyebrow" data-hero-detail><span className="venue-dot"/>{ta?'ஐயர் பங்களா, மதுரை · தூய சைவம்':'Iyer Bungalow, Madurai · Pure vegetarian'}</p>
          <h1 className="venue-hero-title">
            <span data-hero-line>{ta?'மதுரையின்':'Madurai'}</span>
            <span data-hero-line>{ta?'ஆன்மா':'lives'}</span>
            <em data-hero-line>{ta?'இங்கே.':'here.'}</em>
          </h1>
          <p className="venue-hero-intro" data-hero-detail>{ta?'கலை, மரபு, விருந்தோம்பல் — அனைத்தும் ஒன்றாக இணையும் ஓர் உணவு அனுபவம். மருதீஸ்வராவிற்கு அன்புடன் வரவேற்கிறோம்.':'A dining experience where art, tradition and Tamil hospitality come together. Step into Marudheeswara.'}</p>
          <div className="venue-hero-actions" data-hero-detail>
            <a href="#soil" onClick={e=>jump(e,'#soil')} className="venue-primary">{ta?'உள்ளே வாருங்கள்':'Experience Marudheeswara'}<ArrowDown size={17}/></a>
            <a href="#reserve" onClick={e=>jump(e,'#reserve')} className="venue-text-link">{ta?'மேசை முன்பதிவு':'Reserve a table'}<ArrowUpRight size={16}/></a>
          </div>
        </div>
        <div className="venue-hero-bottom">
          <a href="#soil" onClick={e=>jump(e,'#soil')} aria-label={ta?'உள்ளே வாருங்கள்':'Scroll to discover the experience'} className="venue-scroll-cue"><ArrowDown size={16}/><span>{ta?'அனுபவத்தைத் தொடருங்கள்':'Scroll to discover'}</span></a>
          <span className="venue-photo-credit">{ta?'மருதீஸ்வரா உணவுக்கூடம்':'The dining room at Marudheeswara'}</span>
        </div>
      </div>
    </section>
  )
}
