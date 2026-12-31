import { useEffect, useRef, useState } from 'react'
import { Menu, X, Phone } from 'lucide-react'
import { site } from '../data/site'
import BrandLogo from './BrandLogo'
import { useLang } from '../i18n/hooks'
import { getLenis, scrollToTarget, ScrollTrigger } from '../lib/scroll'
import { useSiteData } from '../hooks/useSiteData'
import { WhatsAppGlyph } from './Glyphs'
import { configuredWhatsappNumber, whatsappLink, whatsappDefaultMessage, telLinkOf } from '../lib/whatsapp'

const ANCHORS = [
  { id: '#soil', key: 'story' },
  { id: '#hospitality', key: 'hospitality' },
  { id: '#culinary', key: 'menu' },
  { id: '#gallery', key: 'gallery' },
  { id: '#reviews', key: 'reviews' },
  { id: '#beyond', key: 'beyond' },
]

export default function Header() {
  const { t, lang, setLang } = useLang()
  const { apiOnline, config } = useSiteData()

  const anchors = ANCHORS
  const waNumber = configuredWhatsappNumber(config?.contact?.whatsapp || site.whatsappNumber)
  const callHref = telLinkOf(config?.contact?.phone || (apiOnline ? '' : site.whatsappNumber))
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState(null)
  const lastY = useRef(0)
  const sheetRef = useRef(null)
  const opener = useRef(null)

  /* active-section indicator — brass hairline under the section in view */
  useEffect(() => {
    const triggers = ANCHORS.map((a) =>
      ScrollTrigger.create({
        trigger: a.id,
        start: 'top 45%',
        end: 'bottom 45%',
        onToggle: (self) => {
          if (self.isActive) setActiveSection(a.id)
        },
      }),
    )
    return () => triggers.forEach((tr) => tr.kill())
  }, [])

  /* hide on scroll down, show on scroll up */
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        const y = window.scrollY
        setScrolled(y > 24)
        const delta = y - lastY.current
        if (y <= 100) setActiveSection(null)
        if (menuOpen || y <= 160) setHidden(false)
        else if (Math.abs(delta) > 8) setHidden(delta > 0)
        if (Math.abs(delta) > 8) lastY.current = y
        raf = 0
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [menuOpen])

  /* mobile sheet: scroll lock + Escape + focus trap */
  useEffect(() => {
    if (!menuOpen) return undefined
    getLenis()?.stop()
    const openerNode = opener.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
      if (e.key === 'Tab') {
        const nodes = sheetRef.current?.querySelectorAll('a[href], button:not([disabled])')
        if (!nodes?.length) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    const firstLink = sheetRef.current?.querySelector('a[href], button')
    firstLink?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      getLenis()?.start()
      document.body.style.overflow = previousOverflow
      openerNode?.focus({ preventScroll: true })
    }
  }, [menuOpen])

  const go = (e, id) => {
    e.preventDefault()
    if (menuOpen) setMenuOpen(false)
    // wait for the sheet to close before scrolling on mobile
    setTimeout(() => scrollToTarget(id), menuOpen ? 120 : 0)
  }

  return (
    <>
      <header className={['house-nav',scrolled?'solid':'',hidden?'away':''].join(' ')}>
        <a href="#hero" onClick={e=>go(e,'#hero')} aria-label={site.name.en}>
          <BrandLogo lang={lang} className="official-nav-logo"/>
        </a>
        <nav aria-label={lang==='ta'?'வழிகாட்டி':'Primary'}>
          {anchors.map(a=><a key={a.id} href={a.id} onClick={e=>go(e,a.id)} aria-current={activeSection===a.id?'location':undefined}>{t.nav[a.key]}</a>)}
        </nav>
        <div className="house-actions">
          <button className="house-language" onClick={()=>setLang(lang==='en'?'ta':'en')} lang={lang==='en'?'ta':'en'}>{lang==='en'?'தமிழ்':'English'}</button>
          <a className="house-cta" href="#reserve" onClick={e=>go(e,'#reserve')}>{t.nav.reserve}</a>
          <button ref={opener} className="house-toggle" aria-label={t.nav.openMenu} aria-expanded={menuOpen} onClick={()=>setMenuOpen(true)}><Menu size={26} strokeWidth={1.4}/></button>
        </div>
      </header>

      {/* mobile full-screen sheet */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={t.nav.openMenu}
        data-lenis-prevent
        className={`panel-night fixed inset-0 z-[85] flex flex-col overflow-y-auto transition-[opacity,visibility] duration-400 ${
          menuOpen ? 'visible opacity-100' : 'invisible opacity-0'
        }`}
        {...(menuOpen ? {} : { inert: true, 'aria-hidden': true })}
      >
        <div className="flex h-[68px] items-center justify-between px-4 sm:px-6">
          <BrandLogo lang={lang} className="official-sheet-logo" />
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label={t.nav.closeMenu}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-brass/40 text-jasmine"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex flex-1 flex-col justify-center gap-1 px-8 pb-16" aria-label="Mobile">
          {anchors.map((a, i) => (
            <a
              key={a.id}
              href={a.id}
              onClick={(e) => go(e, a.id)}
              className="group flex items-baseline gap-4 border-b border-brass/15 py-4 text-jasmine"
              style={{
                transition: 'opacity .5s ease, transform .5s ease',
                transitionDelay: menuOpen ? `${120 + i * 60}ms` : '0ms',
                opacity: menuOpen ? 1 : 0,
                transform: menuOpen ? 'none' : 'translateY(14px)',
              }}
            >
              <span className="text-h3 group-hover:text-turmeric">{t.nav[a.key]}</span>
            </a>
          ))}
          <a
            href="#reserve"
            onClick={(e) => go(e, '#reserve')}
            className="group flex items-baseline gap-4 border-b border-brass/15 py-4 text-jasmine"
            style={{
              transition: 'opacity .5s ease, transform .5s ease',
              transitionDelay: menuOpen ? `${120 + anchors.length * 60}ms` : '0ms',
              opacity: menuOpen ? 1 : 0,
              transform: menuOpen ? 'none' : 'translateY(14px)',
            }}
          >
            <span className="text-h3 group-hover:text-turmeric">{t.nav.reserve}</span>
          </a>
        </nav>

        <div className="flex gap-3 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {waNumber && <a
            href={whatsappLink(whatsappDefaultMessage(t), waNumber)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-base btn-primary flex-1"
          >
            <WhatsAppGlyph size={16} />
            {t.nav.whatsapp}
          </a>}
          {callHref && <a href={callHref} className="btn-base btn-outline flex-1 text-jasmine" aria-label={t.beyond.visit.call}>
            <Phone size={16} />
            {t.beyond.visit.call}
          </a>}
        </div>
      </div>
    </>
  )
}
