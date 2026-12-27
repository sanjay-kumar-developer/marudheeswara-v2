/**
 * Shell.jsx — dashboard chrome: sticky top bar (brand + sign out), a left
 * rail with icons + labels on ≥md, and a bottom tab bar on phones. Screens
 * switch by state (no router); each screen owns its own data.
 */
import { useState } from 'react'
import { CalendarDays, Images, LayoutDashboard, LogOut, Plus, Settings, Star, Table2, UtensilsCrossed } from 'lucide-react'
import { OverviewScreen } from './OverviewScreen.jsx'
import { ReservationsScreen } from './ReservationsScreen.jsx'
import { TablesScreen } from './TablesScreen.jsx'
import { MenuScreen } from './MenuScreen.jsx'
import { SettingsScreen } from './SettingsScreen.jsx'
import { PromotionsScreen } from './PromotionsScreen.jsx'
import { ReviewsScreen } from './ReviewsScreen.jsx'
import { BrandMark } from './ui.jsx'

const SCREENS = [
  { id: 'overview', label: 'Overview', short: 'Today', icon: LayoutDashboard, Component: OverviewScreen },
  { id: 'reservations', label: 'Reservations', short: 'Bookings', icon: CalendarDays, Component: ReservationsScreen },
  { id: 'tables', label: 'Tables', short: 'Tables', icon: Table2, Component: TablesScreen },
  { id: 'menu', label: 'Menu', short: 'Menu', icon: UtensilsCrossed, Component: MenuScreen },
  { id: 'promotions', label: 'Offers & Events', short: 'Offers', icon: Images, Component: PromotionsScreen },
  { id: 'reviews', label: 'Guest reviews', short: 'Reviews', icon: Star, Component: ReviewsScreen },
  { id: 'settings', label: 'Settings', short: 'Settings', icon: Settings, Component: SettingsScreen },
]

export function Shell({ onSignOut }) {
  const [screenId, setScreenId] = useState('overview')
  const [menuLaunch, setMenuLaunch] = useState(0)
  const current = SCREENS.find((screen) => screen.id === screenId) ?? SCREENS[0]
  const Current = current.Component

  const go = id => () => { setScreenId(id); setMenuLaunch(0); window.scrollTo({ top: 0, behavior: 'instant' }) }
  const addDish = () => { setScreenId('menu'); setMenuLaunch(n => n + 1); window.scrollTo({ top: 0, behavior: 'instant' }) }

  return (
    <div className="admin-shell min-h-dvh">
      {/* top bar */}
      <header className="sticky top-0 z-30 border-b border-sand/70 bg-jasmine/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 md:max-w-none md:pr-6 md:pl-64">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size={30} />
            <div className="leading-tight">
              <p className="font-display font-semibold text-maroon">Marudheeswara</p>
              <p className="text-[10px] font-bold tracking-[0.22em] text-mute uppercase">Staff</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
          <button type="button" className="btn btn-primary btn-sm" onClick={addDish} aria-label="Quick add new menu dish"><Plus size={14}/> <span className="hidden sm:inline">Add dish</span></button>
          <button type="button" className="btn btn-outline btn-sm" onClick={onSignOut}>
            <LogOut size={14} aria-hidden="true" /> Sign out
          </button>
          </div>
        </div>
      </header>

      {/* left rail (≥md) */}
      <nav
        aria-label="Dashboard sections"
        className="admin-rail fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-sand/70 bg-jasmine/60 pt-20 md:flex"
      >
        {SCREENS.map((screen) => {
          const Icon = screen.icon
          const active = screen.id === current.id
          return (
            <button
              key={screen.id}
              type="button"
              onClick={go(screen.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-11 items-center gap-3 border-l-[3px] px-5 text-sm font-semibold transition-colors ${
                active
                  ? 'border-maroon bg-white/70 text-maroon'
                  : 'border-transparent text-mute hover:bg-white/40 hover:text-ink'
              }`}
            >
              <Icon size={17} aria-hidden="true" />
              {screen.label}
            </button>
          )
        })}
      </nav>

      {/* screen content */}
      <main className="pt-5 pb-28 md:pb-10 md:pl-64">
        <div className="mx-auto max-w-5xl px-4">
          {screenId === 'menu' ? <MenuScreen key={menuLaunch} initialAdd={menuLaunch > 0} /> : <Current />}
        </div>
      </main>

      {/* bottom tab bar (<md) */}
      <nav
        aria-label="Dashboard sections"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-sand/70 bg-jasmine/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="grid grid-cols-7">
          {SCREENS.map((screen) => {
            const Icon = screen.icon
            const active = screen.id === current.id
            return (
              <button
                key={screen.id}
                type="button"
                onClick={go(screen.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[8px] font-bold tracking-tight uppercase ${
                  active ? 'text-maroon' : 'text-mute'
                }`}
              >
                <Icon size={19} aria-hidden="true" />
                {screen.short}
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
