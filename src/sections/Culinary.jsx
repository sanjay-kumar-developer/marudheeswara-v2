import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Plus, Check, Minus, MoveRight, Sparkles, ChevronLeft, ChevronRight, UtensilsCrossed } from 'lucide-react'
import { featured, menu as staticMenu } from '../data/site'
import { useLang, useL } from '../i18n/hooks'
import { useQuality } from '../hooks/useQuality'
import { useSiteData } from '../hooks/useSiteData'
import SectionHeading from '../components/SectionHeading'
import Reveal from '../components/Reveal'
import { BatchReveal } from '../components/Reveal'
import { VegMark } from '../components/Glyphs'
import { useOrder } from '../components/order/useOrder'
import { whatsappLink, buildOrderMessage } from '../lib/whatsapp'
import { WhatsAppGlyph } from '../components/Glyphs'
import { useScrollStory, enter, photoDrift } from '../lib/scrollStory'

const ERAS = ['all', 'traditional', 'contemporary']

/* 3D chunk stays code-split and is imported only when the stage nears the
   viewport (IntersectionObserver in ThaliStageCard). */
const ThaliStage = lazy(() => import('../three/ThaliStage'))

/**
 * Section 4 — "The culinary experience" (cream sheet).
 * Layout borrowed from the reference's "Set your own table": a circular
 * brass thali stage on the left (interactive 3D once the scene mounts — see
 * src/three/ThaliStage.jsx — or a still thali on the low tier), the dish
 * list with add buttons in the middle, and the sticky ticket-style
 * "Your table" card at right, reusing the shared OrderContext.
 * Merges the old Featured section as the "Signature plates" tilted rail.
 */
export default function Culinary() {
  const { t, lang } = useLang()
  const { items } = useOrder()
  /* live menu from the API when reachable; the static site.js menu otherwise */
  const { menu, allItems, apiOnline } = useSiteData()
  const hasSignature = !apiOnline || allItems.some(item => item.featured) || featured.some(card => {
    const original = staticMenu.flatMap(c => c.items).find(item => item.id === card.menuId)
    return original && allItems.some(item => item.name?.en === original.name.en)
  })
  const [era, setEra] = useState('all')
  const [active, setActive] = useState(staticMenu[0].id)
  const tabRefs = useRef({})

  const category = useMemo(() => menu.find((c) => c.id === active) ?? menu[0] ?? { id: active, items: [] }, [menu, active])
  const effectiveActive = category.id
  const dishes = useMemo(
    () => category.items.filter((d) => era === 'all' || d.era === era),
    [category, era],
  )
  const distinct = Object.keys(items).length
  const katoris = Math.min(distinct, 6)

  /* sliding brass indicator follows the active category tab */
  const [indicator, setIndicator] = useState({ x: 0, w: 0 })
  useLayoutEffect(() => {
    const el = tabRefs.current[effectiveActive]
    if (!el) return undefined
    const update = () => setIndicator({ x: el.offsetLeft, w: el.offsetWidth })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el.parentElement)
    observer.observe(el)
    return () => observer.disconnect()
  }, [effectiveActive, lang, menu])

  const onKeyDown = (e) => {
    const ids = menu.map((c) => c.id)
    const idx = ids.indexOf(effectiveActive)
    if (!ids.length) return
    let next = null
    if (e.key === 'ArrowRight') next = ids[(idx + 1) % ids.length]
    else if (e.key === 'ArrowLeft') next = ids[(idx - 1 + ids.length) % ids.length]
    else if (e.key === 'Home') next = ids[0]
    else if (e.key === 'End') next = ids[ids.length - 1]
    if (next) {
      e.preventDefault()
      setActive(next)
      tabRefs.current[next]?.focus()
    }
  }

  return (
    <section id="culinary" className="relative bg-jasmine pb-20 text-ink md:pb-28">

      <div className="venue-wrap venue-menu-inner">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <SectionHeading label={t.culinary.label} titleA={t.culinary.titleA} em={t.culinary.titleB} />
          <Reveal className="max-w-md text-sm leading-relaxed text-mute md:pb-3 md:text-right">
            {t.culinary.sub}
            <span className="mt-2 block text-[11px] font-semibold tracking-[0.08em] text-mute/70 uppercase">
              {menu.some(c => c.sample) ? t.culinary.sampleNote : null}
            </span>
          </Reveal>
        </div>

        {/* Signature food stories — directly above the interactive menu. */}
      {hasSignature && <div className="venue-signatures mt-10 md:mt-14">
        <div className="venue-signature-wrap">
          <div className="venue-signature-panel">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <Reveal as="h3" className="venue-signature-title text-jasmine">{t.culinary.signature.label}</Reveal>
              </div>
              <p className="hidden items-center gap-2 pb-2 text-xs font-semibold tracking-[0.22em] text-sand/70 uppercase sangam-signature-hint">
                {t.culinary.signature.hint}
                <MoveRight size={15} className="animate-pulse-soft" aria-hidden="true" />
              </p>
            </div>
            <SignatureRail />
          </div>
        </div>
      </div>}

        {/* era filter chips over the category tabs */}
        <Reveal className="mt-10">
          <div
            role="group"
            aria-label={t.culinary.filterHint}
            className="flex flex-wrap items-center gap-2"
          >
            <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.18em] text-mute/70 uppercase">
              <Sparkles size={12} aria-hidden="true" />
              {t.culinary.filterHint}
            </span>
            {ERAS.map((id) => {
              const selected = era === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEra(id)}
                  aria-pressed={selected}
                  className={`chip ${
                    selected
                      ? 'border-kumkum bg-kumkum text-jasmine'
                      : 'bg-transparent text-mute hover:border-brass hover:text-ink'
                  }`}
                >
                  {t.culinary.filter[id]}
                </button>
              )
            })}
          </div>
        </Reveal>

        {/* category tabs */}
        <Reveal className="relative mt-4">
          <div
            role="tablist"
            aria-label={t.culinary.tabHint}
            onKeyDown={onKeyDown}
            className="hairline relative -mx-4 flex gap-1 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0"
            style={{ scrollbarWidth: 'none' }}
          >
            {menu.map((cat) => {
              const selected = cat.id === effectiveActive
              return (
                <button
                  key={cat.id}
                  ref={(el) => {
                    tabRefs.current[cat.id] = el
                  }}
                  role="tab"
                  id={`tab-${cat.id}`}
                  aria-selected={selected}
                  aria-controls={`panel-${cat.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(cat.id)}
                  className={`relative z-10 shrink-0 rounded-full px-4 py-3 text-sm font-semibold whitespace-nowrap transition-colors duration-300 min-h-11 ${
                    selected ? 'text-ink' : 'text-mute hover:text-ink'
                  }`}
                >
                  {t.culinary.categories[cat.id] || cat.id}
                </button>
              )
            })}
            <span
              aria-hidden="true"
              className="absolute bottom-1.5 left-0 z-0 h-[2px] rounded-full bg-brass transition-[transform,width] duration-500 ease-[cubic-bezier(0.65,0.05,0.36,1)]"
              style={{ width: indicator.w, transform: `translateX(${indicator.x}px)` }}
            />
          </div>
          {/* scroll affordance: fade hinting more tabs on small screens */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-jasmine to-transparent sm:hidden"
          />
        </Reveal>

        {/* the table: stage | dish list | ticket */}
        <div className="venue-menu-grid mt-10 grid gap-10 xl:grid-cols-[minmax(250px,320px)_minmax(0,1fr)_minmax(245px,300px)] xl:gap-8">
          {/* Thali visualizer stays lazy and demand-driven. */}
          <Reveal variant="scale" className="venue-stage-slot xl:sticky xl:top-24 xl:self-start">
            <ThaliStageCard katoris={katoris} count={distinct} />
          </Reveal>

          {/* dish list */}
          <div
            role="tabpanel"
            id={`panel-${effectiveActive}`}
            aria-labelledby={`tab-${effectiveActive}`}
            className="min-w-0"
          >
            <BatchReveal
              as="ul"
              key={`${active}-${era}-${lang}`}
              stagger={0.06}
              deps={[active, era, lang]}
            >
              {dishes.length === 0 && (
                <li data-batch-item className="rounded-2xl border border-dashed border-brass/40 p-6 text-sm text-mute">
                  {t.culinary.emptyFilter}
                </li>
              )}
              {dishes.map((dish) => (
                <DishRow key={dish.id} dish={dish} />
              ))}
            </BatchReveal>
          </div>

          {/* the ticket */}
          <div className="xl:contents">
            <div className="xl:sticky xl:top-24 xl:self-start">
              <Reveal variant="up"><TableTicket /></Reveal>
            </div>
          </div>
        </div>
      </div>


    </section>
  )
}

/* ------------------------------------------------------------------ */
/*  Dish row                                                           */
/* ------------------------------------------------------------------ */
function DishRow({ dish }) {
  const { t } = useLang()
  const L = useL()
  const { add, items } = useOrder()
  const { showPrices } = useSiteData()
  const qty = items[dish.id] ?? 0
  const soldOut = dish.available === false
  const price = showPrices && dish.price != null ? `₹${dish.price}` : null
  const eraKey = dish.era === 'contemporary' ? 'eraContemporary' : 'eraTraditional'

  return (
    <li
      data-batch-item
      className={`group flex items-start justify-between gap-4 border-b border-brass/20 py-4 first:border-t first:border-brass/20 ${
        soldOut ? 'opacity-55' : ''
      }`}
    >
      {dish.image && <DishPhoto key={dish.image} src={dish.image} className="cinema-dish-thumb" />}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="text-h3 text-[19px] leading-snug">{L(dish.name)}</h3>
          <span
            className={`rounded-full px-2 py-0.5 text-[9px] font-bold tracking-[0.14em] uppercase ${
              dish.era === 'contemporary' ? 'bg-turmeric/20 text-[#8a5f0a]' : 'bg-brass/15 text-[#8a6427]'
            }`}
          >
            {t.culinary[eraKey]}
          </span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-mute">{L(dish.desc)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {dish.veg !== false && <span className="veg-tag">
            <VegMark size={10} aria-hidden="true" /> {t.culinary.pureVeg}
          </span>}
          {price && <span className="text-sm font-semibold text-kumkum">{price}</span>}
          {soldOut && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.08em] text-kumkum uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-kumkum" aria-hidden="true" />
              {t.culinary.notAvailable}
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => add(dish.id)}
        disabled={soldOut}
        aria-label={`${t.culinary.add}: ${L(dish.name)}`}
        className={`relative mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
          soldOut
            ? 'cursor-not-allowed border border-brass/30 text-mute/50'
            : qty > 0
              ? 'bg-leaf text-jasmine'
              : 'bg-kumkum text-jasmine hover:bg-kumkum-deep'
        }`}
      >
        {qty > 0 ? (
          <>
            <Check size={16} aria-hidden="true" />
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-turmeric px-1 text-[10px] font-bold text-night">
              {qty}
            </span>
          </>
        ) : (
          <Plus size={16} aria-hidden="true" />
        )}
      </button>
    </li>
  )
}

/* ------------------------------------------------------------------ */
/*  The thali stage — the interactive 3D scene (moved here from v4's   */
/*  fixed global layer) mounts into this circle when it nears the      */
/*  viewport; frameloop is demand-driven and pauses fully off-screen.  */
/*  The low tier (and any auto-fallback) shows the static thali with   */
/*  softly highlighted katori wells instead.     */
/* ------------------------------------------------------------------ */
function ThaliStageCard({ katoris, count }) {
  const { t } = useLang()
  const stageRef = useRef(null)
  const [sceneOn, setSceneOn] = useState(false) // mount once near viewport
  const [visible, setVisible] = useState(false) // pause/resume off-screen
  const { tier } = useQuality(sceneOn)
  const [overrideTier, setSceneTier] = useState(null) // context-loss fallback
  const sceneTier = overrideTier ?? tier
  const fallback = useCallback(() => setSceneTier('low'), [])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return undefined
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSceneOn(true)
          setVisible(true)
        } else {
          setVisible(false)
        }
      },
      { rootMargin: '60px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const lowStill = sceneTier === 'low' || tier === 'low'

  return (
    <div className="relative mx-auto w-full max-w-[380px]">
      <div
        ref={stageRef}
        className="relative aspect-square w-full rounded-full border border-brass/40 bg-[#f6efdf] p-2 shadow-[inset_0_0_0_1px_rgba(184,134,59,0.2)]"
      >
        <div className="relative h-full w-full overflow-hidden rounded-full bg-night">
          {sceneOn && !lowStill ? (
            <Suspense fallback={<StillThali katoris={katoris} />}>
              <ThaliStage
                tier={sceneTier}
                katoriTarget={katoris}
                active={visible}
                onAutoFallback={fallback}
              />
            </Suspense>
          ) : (
            <StillThali katoris={katoris} />
          )}
        </div>
      </div>
      <p className="mt-4 text-center text-xs font-semibold tracking-[0.14em] text-mute/80 uppercase">
        {count > 0 ? t.culinary.stage.hint : t.culinary.stage.lowHint}
      </p>
    </div>
  )
}

/* static thali image with gently highlighted wells as dishes join */
function StillThali({ katoris }) {
  const { t } = useLang()
  return (
    <div className="h-full w-full">
      <img
        src="/images/thali-800.webp"
        srcSet="/images/thali-800.webp 800w, /images/thali-1400.webp 1400w"
        sizes="(min-width: 1280px) 380px, 92vw"
        width="800"
        height="530"
        alt={t.culinary.stage.still}
        lang="en"
        loading="lazy"
        decoding="async"
        draggable="false"
        className="img-grade h-full w-full object-cover"
      />
      {[...Array(6)].map((_, i) => (
        <span
          key={i}
          className="pointer-events-none absolute rounded-full transition-[box-shadow,opacity] duration-700"
          style={{
            left: `${50 + Math.cos((i / 6) * Math.PI * 2 - Math.PI / 2) * 30}%`,
            top: `${50 + Math.sin((i / 6) * Math.PI * 2 - Math.PI / 2) * 30}%`,
            width: '13%',
            height: '13%',
            transform: 'translate(-50%, -50%)',
            boxShadow: i < katoris ? '0 0 0 2px rgba(227,162,26,0.68), 0 0 10px rgba(227,162,26,0.4)' : 'none',
            opacity: i < katoris ? 1 : 0,
          }}
        />
      ))}
      <div
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{ background: 'radial-gradient(circle, transparent 52%, rgba(20,12,8,0.42) 100%)' }}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  "Your table" — ticket-style card over the shared OrderContext      */
/* ------------------------------------------------------------------ */
function TableTicket() {
  const { t } = useLang()
  const L = useL()
  const { items, setQty, remove, clear, count } = useOrder()
  const { allItems, showPrices, config } = useSiteData()

  const rows = Object.entries(items)
    .map(([id, qty]) => {
      const dish = allItems.find((d) => d.id === id)
      return dish && dish.available !== false ? { id, name: L(dish.name), qty, price: showPrices ? dish.price : null } : null
    })
    .filter(Boolean)

  const total = showPrices ? rows.reduce((a, r) => a + (r.price ?? 0) * r.qty, 0) : null

  const send = () => {
    const message = buildOrderMessage(rows, t.order.messageIntro)
    window.open(whatsappLink(message, config?.contact?.whatsapp || undefined), '_blank', 'noopener')
  }

  return (
    <aside className="ticket overflow-hidden rounded-none border border-brass/40">
      <header className="flex items-baseline justify-between border-b border-dashed border-brass/40 px-5 pt-5 pb-4">
        <h3 className="text-h3 text-[22px]">{t.culinary.table.title}</h3>
        <span className="text-[11px] font-bold tracking-[0.16em] text-[#8a6427] uppercase">
          {t.lang === 'en' && count === 1 ? '1 plate' : t.culinary.table.count.replace('{n}', String(count))}
        </span>
      </header>
      <span className="ticket-notch -left-2.5" aria-hidden="true" />
      <span className="ticket-notch -right-2.5" aria-hidden="true" />

      {rows.length === 0 ? (
        <p className="px-5 py-7 text-sm leading-relaxed text-mute">{t.culinary.table.empty}</p>
      ) : (
        <>
          <ul className="max-h-[264px] overflow-y-auto px-5 py-3" data-lenis-prevent>
            {rows.map((row) => (
              <li key={row.id} className="flex items-center gap-2 border-b border-dashed border-brass/30 py-2.5 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{row.name}</p>
                  {row.price != null && <p className="text-[11px] text-mute">₹{row.price}</p>}
                </div>
                <div className="flex items-center gap-1" role="group" aria-label={`${t.order.qty}: ${row.name}`}>
                  <button
                    type="button"
                    onClick={() => setQty(row.id, row.qty - 1)}
                    aria-label={t.order.decrease}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-brass/50 transition-colors hover:border-turmeric"
                  >
                    <Minus size={11} aria-hidden="true" />
                  </button>
                  <span className="w-5 text-center text-[13px] font-bold" aria-live="polite">
                    {row.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty(row.id, row.qty + 1)}
                    aria-label={t.order.increase}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-brass/50 transition-colors hover:border-turmeric"
                  >
                    <Plus size={11} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(row.id)}
                    aria-label={`${t.order.remove}: ${row.name}`}
                    className="ml-0.5 text-[11px] font-semibold text-mute/70 underline-offset-2 transition-colors hover:text-kumkum hover:underline"
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="px-5 pb-1">
            <div className="ticket-rule" />
            {total != null && (
              <p className="flex items-baseline justify-between pt-3 text-[15px] font-bold">
                {t.culinary.table.total}
                <span>₹{total}</span>
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 px-5 pt-3 pb-5">
            <button type="button" onClick={send} className="btn-base btn-primary w-full">
              <WhatsAppGlyph size={15} />
              {t.culinary.table.send} · {count}
            </button>
            <button
              type="button"
              onClick={clear}
              className="text-center text-xs font-medium text-mute/80 underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              {t.culinary.table.clear}
            </button>
          </div>
        </>
      )}
    </aside>
  )
}

/* ------------------------------------------------------------------ */
/*  Signature plates — tilted card rail (merges the old Featured)      */
/* ------------------------------------------------------------------ */
function DishPhoto({ src, srcSet, sizes, className = '' }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <div className={`cinema-dish-placeholder ${className}`} aria-hidden="true"><UtensilsCrossed size={32} strokeWidth={1.1}/></div>
  return <img src={src} srcSet={srcSet} sizes={sizes} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable="false" className={className} onError={() => setFailed(true)} />
}

function signatureStory(root, desktop) {
  const rail = root.querySelector('.signature-track')
  if (!rail) return
  enter(rail, rail.querySelectorAll('article'), { y: 25, stagger: .1, start: 'top 88%' })
  if (desktop) rail.querySelectorAll('.signature-plate-image img').forEach(img => photoDrift(img, true, 4))
}

function SignatureRail() {
  const { t, lang } = useLang()
  const L = useL()
  const { add, items } = useOrder()
  const { allItems, apiOnline } = useSiteData()
  const root = useRef(null)
  const rail = useRef(null)
  const plates = (() => {
    const custom = allItems.filter(d => d.featured)
    // Staff-picked plates are authoritative. Until configured, show existing
    // illustrative signatures only when their dishes are still in the menu.
    if (custom.length) return custom.map(d => ({
      id: d.id, live: d, name: d.name, line: d.desc, src: d.image, veg: d.veg,
    }))
    const staticDishes = staticMenu.flatMap(c => c.items)
    return featured.flatMap(d => {
      const sd = staticDishes.find(item => item.id === d.menuId)
      const live = allItems.find(item => sd && item.name?.en === sd.name.en)
      if (!live && apiOnline) return []
      return [{ id: d.id, live, name: d.name, line: d.line, src: d.image.src,
        srcSet: `${d.image.src} 800w, ${d.image.src2} 1400w`, veg: live?.veg }]
    })
  })()
  useScrollStory(root, signatureStory, plates.map(p => p.id).join('|') + lang)
  const moveRail = direction => rail.current?.scrollBy({ left: direction * (rail.current.clientWidth * .76), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })

  return (
    <div ref={root}>
      <div ref={rail} className="signature-track mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pt-3 pb-5 [scrollbar-width:none]" data-lenis-prevent-touch>
        {plates.map(dish => {
          const live = dish.live
          const qty = live ? (items[live.id] ?? 0) : 0
          const soldOut = !live || live.available === false
          return (
            <article key={dish.id} className="group relative flex h-[54vh] max-h-[460px] min-h-[360px] w-[74vw] shrink-0 snap-center flex-col overflow-hidden border border-brass/25 bg-[#241509] sm:w-[340px]">
              <div className="signature-plate-image relative min-h-0 flex-1 overflow-hidden">
                <DishPhoto key={dish.src} src={dish.src} srcSet={dish.srcSet} sizes="(min-width: 640px) 340px, 74vw" className="h-full w-full object-cover"/>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-night/75 to-transparent" aria-hidden="true"/>
                {dish.veg !== false && <span className="absolute top-5 right-5 inline-flex items-center gap-1.5 border border-leaf/50 bg-night/90 px-2.5 py-1.5 text-[10px] font-bold text-[#9cc98a] uppercase"><VegMark size={10}/>{t.culinary.pureVeg}</span>}
              </div>
              <div className="relative flex min-h-[108px] items-end justify-between gap-4 p-5">
                <div className="min-w-0"><h3 className="text-h3 text-jasmine">{L(dish.name)}</h3><p className="mt-1 text-sm leading-relaxed text-sand/85">{L(dish.line)}</p></div>
                <button type="button" onClick={() => live && add(live.id)} disabled={soldOut} aria-label={`${t.culinary.add}: ${L(dish.name)}`} className={`relative inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors ${soldOut ? 'cursor-not-allowed border border-brass/30 text-sand/40' : qty > 0 ? 'bg-leaf text-jasmine' : 'bg-kumkum text-jasmine hover:bg-kumkum-deep'}`}><Plus size={18}/>{qty > 0 && <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-turmeric px-1 text-[10px] font-bold text-night">{qty}</span>}</button>
              </div>
            </article>
          )
        })}
      </div>
      {plates.length > 1 && <div className="sangam-signature-controls flex justify-end gap-2"><button type="button" className="signature-arrow" onClick={() => moveRail(-1)} aria-label={lang === 'ta' ? 'முந்தைய உணவு' : 'Previous signature dish'}><ChevronLeft size={20}/></button><button type="button" className="signature-arrow" onClick={() => moveRail(1)} aria-label={lang === 'ta' ? 'அடுத்த உணவு' : 'Next signature dish'}><ChevronRight size={20}/></button></div>}
    </div>
  )
}
