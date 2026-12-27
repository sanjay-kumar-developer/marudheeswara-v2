import { useEffect, useRef, useState } from 'react'
import { Menu, X, Phone } from 'lucide-react'
import { site } from '../data/site'
import { useLang } from '../i18n/hooks'
import { getLenis, scrollToTarget, ScrollTrigger } from '../lib/scroll'
import { useSiteData } from '../hooks/useSiteData'
import { WhatsAppGlyph } from './Glyphs'
import { whatsappLink, whatsappDefaultMessage, telLinkOf } from '../lib/whatsapp'

const ANCHORS = [
  { id: '#soil', key: 'story' },
  { id: '#hospitality', key: 'hospitality' },
  { id: '#culinary', key: 'menu' },
  { id: '#updates', key: 'updates' },
  { id: '#beyond', key: 'beyond' },
]

/**
 * Header v5 — floating pill navbar at top centre (reference-site pattern):
 * logo · links · EN/TA · Reserve. All v4 logic is kept: active-section
 * underline, hide on scroll-down / show on scroll-up, and the mobile
 * full-screen sheet with focus trap + Escape.
 */
export default function Header() {
  const { t, lang, setLang } = useLang()
  const { apiOnline, config, promotions } = useSiteData()
  const hasPromotions = promotions.length > 0
  const anchors = ANCHORS.filter(a => a.id !== '#updates' || hasPromotions)
  const waNumber = config?.contact?.whatsapp || site.whatsappNumber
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
    const triggers = ANCHORS.filter(a => a.id !== '#updates' || hasPromotions).map((a) =>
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
  }, [hasPromotions])

  /* hide on scroll down, show on scroll up */
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        const y = window.scrollY
        setScrolled(y > 24)
        const delta = y - lastY.current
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
      {/* the pill rides a full-width rail so the hide transform never fights
          the centering translate */}
      <div
        className={`pointer-events-none cinema-header-rail fixed inset-x-0 top-0 z-[60] flex justify-center transition-[transform,opacity] duration-500 ease-out ${scrolled ? 'cinema-header-solid' : ''} ${
          hidden ? '-translate-y-[130%] opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <header
          className={`nav-pill pointer-events-auto flex max-w-full items-center gap-3 rounded-full border py-1.5 pr-1.5 pl-3.5 transition-[border-color,box-shadow] duration-500 sm:gap-4 ${
            scrolled ? 'border-brass/45 shadow-[0_18px_48px_-16px_rgba(10,5,3,0.72)]' : 'border-brass/25'
          }`}
        >
          {/* wordmark */}
          <a
            href="#hero"
            onClick={(e) => go(e, '#hero')}
            className="group flex shrink-0 items-center gap-2.5 py-0.5 text-jasmine"
            aria-label={site.name.en}
          >
            <img
              src="/icons/logo-128.png"
              alt=""
              width="30"
              height="30"
              className="h-[30px] w-[30px] rounded-full ring-1 ring-brass/30 transition-transform duration-500 group-hover:scale-[1.04]"
            />
            <span className="leading-none">
              <span className="font-brand block text-[15.5px] leading-none tracking-tight xl:text-[16.5px]">{site.name.en}</span>
              <span className="mt-[4px] hidden text-[8.5px] leading-none tracking-[0.08em] text-sand/80 md:block" lang="ta">
                {site.name.ta}
              </span>
            </span>
          </a>

          <span
            className="hidden h-6 w-px bg-gradient-to-b from-transparent via-brass/50 to-transparent xl:block"
            aria-hidden="true"
          />

          {/* desktop links */}
          <nav className="hidden items-center gap-1 xl:flex" aria-label="Primary">
            {anchors.map((a) => {
              const active = activeSection === a.id
              return (
                <a
                  key={a.id}
                  href={a.id}
                  onClick={(e) => go(e, a.id)}
                  aria-current={active ? 'true' : undefined}
                  className={`link-underline relative rounded-full px-3.5 py-2 text-[13.5px] font-medium tracking-[0.01em] transition-colors duration-300 ${
                    active ? 'bg-jasmine/[0.07] text-jasmine' : 'text-sand/80 hover:bg-jasmine/[0.05] hover:text-jasmine'
                  }`}
                >
                  {t.nav[a.key]}
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-0.5 left-1/2 h-px w-[55%] -translate-x-1/2 bg-turmeric transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      active ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </a>
              )
            })}
          </nav>

          {/* language toggle — one compact segmented control */}
          <div
            className="flex shrink-0 items-center gap-0.5 rounded-full border border-brass/25 bg-night/40 p-0.5 text-[11px] font-semibold"
            role="group"
            aria-label="Language / மொழி"
          >
            {['en', 'ta'].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                lang={code}
                className={`min-h-10 rounded-full px-2.5 tracking-[0.02em] transition-colors duration-300 ${
                  lang === code ? 'bg-brass/30 text-jasmine' : 'text-sand/70 hover:text-jasmine'
                }`}
              >
                {code === 'en' ? 'EN' : 'தமிழ்'}
              </button>
            ))}
          </div>

          {/* Reserve CTA */}
          <a
            href="#reserve"
            onClick={(e) => go(e, '#reserve')}
            className="btn-base btn-primary hidden h-9 min-h-9 px-[18px] text-[12.5px] tracking-[0.03em] sm:inline-flex"
          >
            {t.nav.reserve}
          </a>

          {/* hamburger (mobile) */}
          <button
            type="button"
            ref={opener}
            onClick={() => setMenuOpen(true)}
            aria-label={t.nav.openMenu}
            aria-expanded={menuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-brass/40 text-jasmine xl:hidden"
          >
            <Menu size={18} />
          </button>
        </header>
      </div>

      {/* mobile full-screen sheet */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={t.nav.openMenu}
        data-lenis-prevent
        className={`panel-night fixed inset-0 z-[85] flex flex-col overflow-y-auto transition-[opacity,visibility] duration-400 xl:hidden ${
          menuOpen ? 'visible opacity-100' : 'invisible opacity-0'
        }`}
        {...(menuOpen ? {} : { inert: true, 'aria-hidden': true })}
      >
        <div className="flex h-[68px] items-center justify-between px-4 sm:px-6">
          <span className="font-brand text-lg text-jasmine">{site.name.en}</span>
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
          <a
            href={whatsappLink(whatsappDefaultMessage(t), waNumber)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-base btn-primary flex-1"
          >
            <WhatsAppGlyph size={16} />
            {t.nav.whatsapp}
          </a>
          {callHref && <a href={callHref} className="btn-base btn-outline flex-1 text-jasmine" aria-label={t.beyond.visit.call}>
            <Phone size={16} />
            {t.beyond.visit.call}
          </a>}
        </div>
      </div>
    </>
  )
}
