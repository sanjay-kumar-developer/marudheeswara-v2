import { useEffect, useMemo, useState } from 'react'
import { apiGet } from '../lib/api'
import { menu as staticMenu, site } from '../data/site'
import { sourcedReviews } from '../data/reviews'
import { demoPromotions } from '../data/promotions'
import { SiteDataContext } from './siteDataContext'

/**
 * SiteDataProvider — the public site's live-data layer (v6 Part D).
 *
 * Loads /api/public/config + /api/public/menu once on mount. When the API
 * is reachable, sections render live hours/menu/prices and the reservation
 * card books online. When it is NOT reachable (static hosting, server
 * down), everything falls back to the v5 static data (site.js) —
 * WhatsApp-only booking with sample slots — with no console errors.
 */

/* v5-fallback config derived from site.js — no invented facts */
const FALLBACK_CONFIG = {
  hours: site.hours, // null until verified
  slotInterval: 30,
  diningDuration: 90,
  lastSeatingBuffer: 30,
  maxPartySize: 12,
  bookingWindowDays: site.reservation.days,
  bookingsOpen: true,
  showPrices: site.showPrices,
  contact: {
    whatsapp: site.whatsappNumber,
    phone: site.whatsappNumber, // v5: the WhatsApp number doubles as the call number
    address: '',
    directions: site.directionsUrl,
  },
  social: {},
}

export function SiteDataProvider({ children }) {
  const [config, setConfig] = useState(null)
  const [menuItems, setMenuItems] = useState(null)
  const [promotions, setPromotions] = useState(null)
  const [reviews, setReviews] = useState(null)

  useEffect(() => {
    let alive = true
    let initialized = false
    let busy = false
    let lastFetch = 0
    const refresh = async () => {
      if (busy || (initialized && Date.now() - lastFetch < 1000)) return
      busy = true
      lastFetch = Date.now()
      const [cfg, menu, banners, guestReviews] = await Promise.all([apiGet('/api/public/config'), apiGet('/api/public/menu'), apiGet('/api/public/promotions'), apiGet('/api/public/reviews')])
      busy = false
      if (!alive) return
      if (cfg && typeof cfg === 'object' && !Array.isArray(cfg) && cfg.hours) {
        setConfig(prev => prev !== FALLBACK_CONFIG && JSON.stringify(prev) === JSON.stringify(cfg) ? prev : cfg)
      } else if (!initialized) setConfig(FALLBACK_CONFIG)
      // Booking availability must not depend on whether the menu request succeeded.
      if (Array.isArray(menu)) setMenuItems(prev => JSON.stringify(prev) === JSON.stringify(menu) ? prev : menu)
      if (Array.isArray(banners)) setPromotions(prev => JSON.stringify(prev) === JSON.stringify(banners) ? prev : banners)
      else if (!initialized) setPromotions(cfg ? [] : demoPromotions)
      if (Array.isArray(guestReviews)) setReviews(prev => JSON.stringify(prev) === JSON.stringify(guestReviews) ? prev : guestReviews)
      else if (!initialized) setReviews(cfg ? [] : sourcedReviews)
      initialized = true
    }
    const onFocus = () => { if (!document.hidden) refresh() }
    refresh()
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    const ticker = setInterval(onFocus, 60_000)
    return () => {
      alive = false
      clearInterval(ticker)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [])

  /* Group the flat API menu by category (stable order: server sort + id).
     Shape mirrors site.js: [{ id, sample, items: [...] }] with the same
     dish fields the components already read (name/desc/era/available/price). */
  const menu = useMemo(() => {
    if (!menuItems) return staticMenu
    const byCat = new Map()
    for (const item of menuItems) {
      const cat = item.category || 'other'
      if (!byCat.has(cat)) byCat.set(cat, [])
      byCat.get(cat).push({
        id: String(item.id),
        sample: item.sample === true || item.sample === 1,
        name: item.name,
        desc: item.description,
        price: item.price ?? null,
        era: item.era,
        available: item.available !== false && item.available !== 0,
        featured: item.featured === true || item.featured === 1,
        image: item.image || '',
        veg: item.veg !== false,
      })
    }
    const order = staticMenu.map(c => c.id)
    const rank = id => order.includes(id) ? order.indexOf(id) : order.length
    return [...byCat.entries()].sort(([a],[b]) => rank(a)-rank(b)).map(([id, items]) => ({ id, sample: items.some((i) => i.sample), items }))
  }, [menuItems])

  const apiOnline = config !== null && config !== FALLBACK_CONFIG
  const effectiveShowPrices = apiOnline ? menuItems !== null && config?.showPrices === true : site.showPrices

  const value = useMemo(
    () => ({
      apiOnline,
      loading: config === null,
      config: config ?? FALLBACK_CONFIG,
      menu,
      promotions: promotions ?? [],
      reviews: reviews ?? [],
      /* flat dish list across categories (order builder lookups) */
      allItems: menu.flatMap((c) => c.items),
      /* prices render only when the API says showPrices AND a price is set
         (the API omits prices entirely while showPrices is false); in
         fallback mode the static site.js rule applies unchanged */
      showPrices: effectiveShowPrices,
    }),
    [apiOnline, config, menu, effectiveShowPrices, promotions, reviews],
  )

  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>
}
