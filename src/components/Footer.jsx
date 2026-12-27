import { useMemo, useRef } from 'react'
import { ArrowUp, Phone, MapPin } from 'lucide-react'
import { site } from '../data/site'
import { useLang, useL } from '../i18n/hooks'
import { useSiteData } from '../hooks/useSiteData'
import { scrollToTarget } from '../lib/scroll'
import { useScrollStory, enter } from '../lib/scrollStory'
import { WhatsAppGlyph } from './Glyphs'
import { whatsappLink, whatsappDefaultMessage, telLinkOf, directionsLinkOf } from '../lib/whatsapp'

/**
 * Footer v5 — premium footer: an outlined marquee ribbon above the giant
 * wordmark reveal (the wordmark still rises inside as the sheet above slides
 * away), then the link columns. Rises underneath the "Beyond" section with
 * the v4 scrub mechanic.
 */
function footerStory(root) {
  const grid = root.querySelector('.cinema-footer-grid')
  enter(grid, grid.children, { y: 20, stagger: .14, start: 'top 94%' })
}
export default function Footer() {
  const { t, lang } = useLang()
  const root = useRef(null)
  useScrollStory(root, footerStory, lang)
  const L = useL()
  const { apiOnline, config } = useSiteData()
  const contact = config?.contact ?? {}
  const waNumber = contact.whatsapp || site.whatsappNumber
  const phoneForCall = contact.phone || (apiOnline ? '' : site.whatsappNumber)
  const telHref = telLinkOf(phoneForCall)
  const dirUrl = directionsLinkOf(contact.directions)

  /* opening hours (live) — only when actually set, never invented */
  const hoursRows = useMemo(() => {
    if (!apiOnline || !config?.hours) return null
    const loc = document.documentElement.lang === 'ta' ? 'ta-IN' : 'en-IN'
    const rows = []
    for (let w = 0; w < 7; w += 1) {
      const day = config.hours[String(w)]
      if (!day) continue
      const name = new Intl.DateTimeFormat(loc, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 7 + w)))
      const closed = day.closed || !Array.isArray(day.windows) || day.windows.length === 0
      rows.push(`${name} ${closed ? t.beyond.visit.closedDay : day.windows.map((win) => `${win.open}–${win.close}`).join(' · ')}`)
    }
    return rows.length ? rows : null
  }, [apiOnline, config, t])

  const links = [
    { id: '#soil', label: t.nav.story },
    { id: '#hospitality', label: t.nav.hospitality },
    { id: '#culinary', label: t.nav.menu },
    { id: '#reviews', label: lang === 'ta' ? 'மதிப்புரைகள்' : 'Guest reviews' },
    { id: '#beyond', label: t.nav.beyond },
    { id: '#reserve', label: t.nav.reserve },
  ]

  return (
    <footer ref={root} className="cinema-footer relative z-10 pb-28 text-jasmine md:pb-10">
      <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="cinema-footer-grid grid gap-10 md:grid-cols-[1.4fr_1fr_1fr] md:gap-8">
          {/* wordmark */}
          <div>
            <p className="font-brand text-3xl tracking-tight md:text-4xl">{site.name.en}</p>
            <p className="mt-1 text-sm text-sand" lang="ta">
              {site.name.ta}
            </p>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-sand/80">{t.footer.tagline}</p>
          </div>

          {/* explore */}
          <nav aria-label={t.footer.nav}>
            <p className="text-eyebrow text-sand/70">{t.footer.nav}</p>
            <ul className="mt-4 space-y-2.5">
              {links.map((l) => (
                <li key={l.id}>
                  <a
                    href={l.id}
                    onClick={(e) => {
                      e.preventDefault()
                      scrollToTarget(l.id)
                    }}
                    className="link-underline text-sm text-jasmine/85 hover:text-jasmine"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* reach */}
          <div>
            <p className="text-eyebrow text-sand/70">{t.footer.reach}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a
                  href={whatsappLink(whatsappDefaultMessage(t), waNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-jasmine/85 hover:text-jasmine"
                >
                  <WhatsAppGlyph size={14} /> {t.common.whatsapp}
                </a>
              </li>
              {telHref && (
                <li>
                  <a href={telHref} className="inline-flex items-center gap-2 text-jasmine/85 hover:text-jasmine">
                    <Phone size={14} /> {t.beyond.visit.call}
                  </a>
                </li>
              )}
              <li>
                <a
                  href={dirUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-jasmine/85 hover:text-jasmine"
                >
                  <MapPin size={14} /> {L(site.area)}
                </a>
              </li>
            </ul>
            {hoursRows && (
              <ul className="mt-5 space-y-1.5 border-t border-brass/15 pt-4 text-[12.5px] text-sand/80">
                {hoursRows.map((row) => (
                  <li key={row}>{row}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-brass/15 pt-6 sm:flex-row sm:items-center">
          <p className="text-xs leading-relaxed text-sand/75">{t.footer.demo}</p>
          <button
            type="button"
            onClick={() => scrollToTarget('#hero', { offset: 0 })}
            className="inline-flex items-center gap-2 text-xs font-semibold text-sand/80 hover:text-turmeric"
            aria-label={t.footer.toTop}
          >
            <ArrowUp size={14} aria-hidden="true" />
            {t.footer.toTop}
          </button>
        </div>
      </div>
    </footer>
  )
}
