import { useEffect, useRef, useState } from 'react'
import { Minus, Plus, Trash2, X, ShoppingBag } from 'lucide-react'
import { useOrder } from './useOrder'
import { useLang, useL } from '../../i18n/hooks'
import { useSiteData } from '../../hooks/useSiteData'
import { getLenis, scrollToTarget } from '../../lib/scroll'
import { WhatsAppGlyph } from '../Glyphs'
import { configuredWhatsappNumber, whatsappLink, buildOrderMessage } from '../../lib/whatsapp'

/* ------------------------------------------------------------------ */
/*  Floating pill — "Your selection · N"                               */
/* ------------------------------------------------------------------ */
export function OrderPill({ open, onOpen, hidden }) {
  const { count } = useOrder()
  const { t } = useLang()
  const [bump, setBump] = useState(0)
  const prev = useRef(count)

  useEffect(() => {
    if (count > prev.current) setBump((b) => b + 1)
    prev.current = count
  }, [count])

  if (count === 0 || open || hidden) return null

  return (
    <button
      type="button"
      onClick={onOpen}
      key={bump}
      aria-label={`${t.order.pill} — ${count} ${count === 1 ? t.order.pillCount : t.order.pillCountPlural}`.replace('{n}', count)}
      className="animate-pill-bump fixed bottom-[calc(84px+env(safe-area-inset-bottom))] right-4 z-[56] flex items-center gap-2.5 rounded-full border border-brass/40 bg-night/90 py-2.5 pr-5 pl-3 text-sm font-semibold text-jasmine shadow-[0_14px_38px_-12px_rgba(0,0,0,0.65)] backdrop-blur-md lg:bottom-6"
    >
      <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-kumkum">
        <ShoppingBag size={14} aria-hidden="true" />
        <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-turmeric px-1 text-[10px] font-bold text-night">
          {count}
        </span>
      </span>
      <span className="hidden sm:inline">
        {t.order.pill} · {count}
      </span>
      <span className="sm:hidden">{count}</span>
    </button>
  )
}

/* ------------------------------------------------------------------ */
/*  Drawer — list, steppers, send on WhatsApp                          */
/* ------------------------------------------------------------------ */
export function OrderDrawer({ open, onClose }) {
  const { items, count, setQty, remove, clear } = useOrder()
  const { t } = useLang()
  const L = useL()
  const panelRef = useRef(null)
  const prevFocus = useRef(null)

  /* lock scroll, Escape, trap focus, restore */
  useEffect(() => {
    if (!open) return undefined
    prevFocus.current = document.activeElement
    getLenis()?.stop()
    const onKey = (e) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key === 'Tab') {
        const nodes = panelRef.current?.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled])',
        )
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
    const first = panelRef.current?.querySelector('button, a')
    first?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      getLenis()?.start()
      prevFocus.current?.focus?.()
    }
  }, [open, onClose])

  /* resolved rows: id → name (current language), qty, price — from the live
     menu when the API is reachable, the static menu otherwise */
  const { allItems, showPrices, config } = useSiteData()
  const rows = Object.entries(items)
    .map(([id, qty]) => {
      const dish = allItems.find((d) => d.id === id)
      return dish && dish.available !== false ? { id, name: L(dish.name), qty, price: showPrices ? dish.price : null } : null
    })
    .filter(Boolean)

  const destination = configuredWhatsappNumber(config?.contact?.whatsapp)
  const send = () => {
    const message = buildOrderMessage(rows, t.order.messageIntro)
    window.open(whatsappLink(message, destination || ''), '_blank', 'noopener')
  }

  return (
    <div className={`fixed inset-0 z-[88] ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open} inert={!open}>
      {/* backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-night/70 backdrop-blur-[3px] transition-opacity duration-500 ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {/* panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t.order.drawerTitle}
        data-lenis-prevent
        className={`panel-night absolute inset-x-0 bottom-0 flex max-h-[82dvh] flex-col rounded-t-3xl border-t border-brass/25 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:left-auto sm:right-0 sm:top-0 sm:max-h-none sm:w-[430px] sm:rounded-none sm:rounded-l-3xl sm:border-t-0 sm:border-l ${
          open ? 'translate-y-0' : 'translate-y-full sm:translate-y-0 sm:translate-x-full'
        }`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-4">
          <h2 className="text-h3 text-jasmine">{t.order.drawerTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.order.close}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-brass/40 text-jasmine hover:border-turmeric"
          >
            <X size={18} />
          </button>
        </div>

        <div className="hairline-t mx-6" />

        {rows.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
            <ShoppingBag size={30} className="text-brass/60" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-sand">{t.order.drawerEmpty}</p>
            <button
              type="button"
              onClick={() => {
                onClose()
                setTimeout(() => scrollToTarget('#culinary'), 150)
              }}
              className="btn-base btn-outline text-jasmine"
            >
              {t.order.browseMenu}
            </button>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-6 py-4" data-lenis-prevent>
              {rows.map((row) => (
                <li key={row.id} className="flex items-center gap-3 border-b border-brass/12 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-jasmine">{row.name}</p>
                    {row.price ? <p className="text-xs text-sand/80">₹{row.price}</p> : null}
                  </div>
                  <div className="flex items-center gap-1.5" role="group" aria-label={`${t.order.qty}: ${row.name}`}>
                    <button
                      type="button"
                      onClick={() => setQty(row.id, row.qty - 1)}
                      aria-label={t.order.decrease}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-brass/40 text-jasmine hover:border-turmeric"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-7 text-center text-sm font-bold text-jasmine" aria-live="polite">{row.qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty(row.id, row.qty + 1)}
                      aria-label={t.order.increase}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-brass/40 text-jasmine hover:border-turmeric"
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(row.id)}
                      aria-label={`${t.order.remove}: ${row.name}`}
                      className="ml-1 flex h-9 w-9 items-center justify-center rounded-full text-sand/70 hover:text-kumkum"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-3 border-t border-brass/20 px-6 py-5">
              <button type="button" onClick={send} className="btn-base btn-primary w-full">
                <WhatsAppGlyph size={16} />
                {destination?t.order.send:(t.lang==='ta'?'பட்டியலைப் பகிர்':'Share selection')} · {count}
              </button>
              <button
                type="button"
                onClick={clear}
                className="w-full text-center text-xs font-medium text-sand/70 underline-offset-4 hover:text-jasmine hover:underline"
              >
                {t.order.clear}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
