import { useCallback, useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useLang } from '../i18n/hooks'
import { getLenis } from '../lib/scroll'

/**
 * Gallery lightbox: Escape closes, arrows navigate, touch swipe, focus is
 * trapped and restored. Images crossfade via a simple key change + CSS.
 */
export default function Lightbox({ photos, index, onClose, onNavigate }) {
  const { t, lang } = useLang()
  const dialogRef = useRef(null)
  const prevFocus = useRef(null)
  const touchStart = useRef(null)
  const total = photos.length

  const go = useCallback(
    (dir) => {
      onNavigate((index + dir + total) % total)
    },
    [index, total, onNavigate],
  )

  useEffect(() => {
    prevFocus.current = document.activeElement
    dialogRef.current?.focus()
    getLenis()?.stop()

    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'Tab') {
        const nodes = dialogRef.current?.querySelectorAll('button:not([disabled])')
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
    return () => {
      document.removeEventListener('keydown', onKey)
      getLenis()?.start()
      prevFocus.current?.focus?.()
    }
  }, [onClose, go])

  const onTouchStart = (e) => {
    touchStart.current = e.touches[0].clientX
  }
  const onTouchEnd = (e) => {
    if (touchStart.current == null) return
    const dx = e.changedTouches[0].clientX - touchStart.current
    if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1)
    touchStart.current = null
  }

  if (!photos[index]) return null
  const photo = photos[index]

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={photo.caption?.[lang] ?? photo.caption?.en}
      tabIndex={-1}
      className="fixed inset-0 z-[92] flex flex-col bg-night/96 backdrop-blur-sm outline-none"
      data-lenis-prevent
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* top bar */}
      <div className="flex items-center justify-between px-4 py-3 sm:px-8">
        <p className="text-sm text-sand">
          {index + 1} {t.gallery.counter} {total}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.gallery.close}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-brass/40 text-jasmine hover:border-turmeric"
        >
          <X size={18} />
        </button>
      </div>

      {/* image */}
      <div className="relative flex flex-1 items-center justify-center px-4 pb-4 sm:px-8">
        <img
          key={photo.id}
          src={photo.image.src2}
          width={photo.image.w > 800 ? 1400 : photo.image.w}
          height={photo.image.h}
          alt={photo.image.alt?.[lang] || ''}
          lang={lang}
          className="img-grade max-h-[70dvh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
          style={{ animation: 'lightbox-in 0.5s cubic-bezier(0.16,1,0.3,1)' }}
        />

        {/* prev / next */}
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label={t.gallery.prev}
          className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full border border-brass/40 bg-night/60 p-3 text-jasmine backdrop-blur hover:border-turmeric sm:left-6"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label={t.gallery.next}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full border border-brass/40 bg-night/60 p-3 text-jasmine backdrop-blur hover:border-turmeric sm:right-6"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* caption */}
      <p className="px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center text-sm text-sand sm:pb-6">
        {photo.caption?.[lang] ?? photo.caption?.en}
      </p>

      <style>{`
        @keyframes lightbox-in {
          from { opacity: 0; transform: scale(0.965); }
          to { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  )
}
