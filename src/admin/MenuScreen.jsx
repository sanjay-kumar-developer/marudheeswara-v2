/**
 * MenuScreen.jsx — dishes grouped by category with inline Available toggles
 * and price fields (optimistic patches + toasts), a global "Show prices on
 * website" switch, an add/edit drawer and delete-with-confirm. A brass
 * "sample data" banner stays visible while any seeded dish remains.
 */
import { useMemo, useState } from 'react'
import { AlertTriangle, Pencil, Plus, Search, Trash2, UtensilsCrossed, X, Star } from 'lucide-react'
import { apiDelete, apiGet, apiPatch, apiPut } from './api.js'
import { useAsyncData } from './hooks.js'
import { useToast } from './useToast.js'
import { ConfirmDialog, EmptyState, ErrorState, SkeletonRows, Switch } from './ui.jsx'
import { MenuDrawer } from './MenuDrawer.jsx'

function SampleBanner({ count }) {
  return (
    <div
      role="status"
      className="mb-4 flex items-start gap-3 rounded-xl border border-brass/50 bg-turmeric/15 px-4 py-3"
    >
      <AlertTriangle size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-[#8a6420]" />
      <div>
        <p className="text-sm font-bold text-[#7d5a1e]">Sample data — replace before launch</p>
        <p className="mt-0.5 text-xs text-[#7d5a1e]/80">
          {count} {count === 1 ? 'dish is' : 'dishes are'} still the seeded sample menu. Edit or delete{' '}
          {count === 1 ? 'it' : 'them'} and add the real menu.
        </p>
      </div>
    </div>
  )
}

function MenuRow({ item, onEdit, onDelete, onPatch, busyFields }) {
  const { name, description } = item
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
      <div className="admin-dish-thumb" aria-hidden="true">{item.image ? <img src={item.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = 'none' }} /> : <UtensilsCrossed size={19} />}</div>
      <div className="min-w-44 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-ink">
          {name.en}
          {item.featured && <Star size={13} className="text-brass" aria-label="Featured" fill="currentColor" />}
          {item.sample ? (
            <span className="badge badge-pending" title="Seeded sample item">
              sample
            </span>
          ) : null}
        </p>
        <p className="truncate text-xs text-mute">
          {[name.ta, description.en, item.era === 'contemporary' ? 'contemporary' : ''].filter(Boolean).join(' · ')}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor={`price-${item.id}`}>
          Price for {name.en} (rupees)
        </label>
        <span aria-hidden="true" className="text-xs font-bold text-mute">
          ₹
        </span>
        <input
          key={`${item.id}-${item.price}`}
          id={`price-${item.id}`}
          type="number"
          inputMode="numeric"
          min={0}
          disabled={busyFields.has(`${item.id}:price`)}
          placeholder="—"
          defaultValue={item.price === null || item.price === undefined ? '' : item.price}
          className="input num w-20 px-2 text-center"
          aria-label={`Price for ${name.en} in rupees, leave blank for none`}
          onBlur={(event) => onPatch(item, 'price', event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              event.currentTarget.blur()
            }
          }}
        />
      </div>

      <div className="flex items-center gap-2">
        <Switch
          checked={item.available}
          disabled={busyFields.has(`${item.id}:available`)}
          onChange={(value) => onPatch(item, 'available', value)}
          label={`${item.available ? 'Mark' : 'Set'} ${name.en} as ${item.available ? 'unavailable' : 'available'}`}
        />
        <span className="w-14 text-[11px] font-bold tracking-wide uppercase" aria-hidden="true">
          {item.available ? <span className="text-leaf">On menu</span> : <span className="text-mute">Sold out</span>}
        </span>
      </div>

      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={() => onEdit(item)}
        aria-label={`Edit ${name.en}`}
      >
        <Pencil size={12} aria-hidden="true" /> Edit
      </button>
      <button
        type="button"
        className="btn btn-danger btn-sm"
        onClick={() => onDelete(item)}
        aria-label={`Delete ${name.en}`}
      >
        <Trash2 size={12} aria-hidden="true" /> Delete
      </button>
    </li>
  )
}

export function MenuScreen({ initialAdd = false }) {
  const toast = useToast()
  const menu = useAsyncData(() => apiGet('/api/admin/menu'), [])
  const settings = useAsyncData(() => apiGet('/api/admin/settings'), [])

  const [editing, setEditing] = useState(initialAdd ? { new: true, category: '' } : null)
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const openNew = (category = '') => setEditing({ new: true, category })
  
  const [deleting, setDeleting] = useState(null) // item | null
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [priceBusy, setPriceBusy] = useState(() => new Set())
  const [settingsBusy, setSettingsBusy] = useState(false)

  const items = menu.data ?? []
  const sampleCount = useMemo(() => (menu.data ?? []).filter((item) => item.sample).length, [menu.data])
  const categories = useMemo(
    () => [...new Set((menu.data ?? []).map((item) => item.category))],
    [menu.data]
  )
  const availableCount = items.filter(item => item.available).length
  const featuredCount = items.filter(item => item.featured).length
  const filteredItems = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    return (menu.data ?? []).filter(item => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
      if (statusFilter === 'available' && !item.available) return false
      if (statusFilter === 'soldout' && item.available) return false
      if (statusFilter === 'featured' && !item.featured) return false
      if (statusFilter === 'sample' && !item.sample) return false
      return !q || [item.name.en, item.name.ta, item.category, item.description.en, item.description.ta]
        .some(value => String(value ?? '').toLocaleLowerCase().includes(q))
    })
  }, [menu.data, query, categoryFilter, statusFilter])
  const grouped = useMemo(() => {
    const map = new Map()
    for (const item of filteredItems) {
      if (!map.has(item.category)) map.set(item.category, [])
      map.get(item.category).push(item)
    }
    return map
  }, [filteredItems])

  const showPrices = settings.data?.showPrices ?? false
  const pricesBusy = priceBusy.size > 0

  /** Optimistic inline patch (price / available) with revert + toast. */
  const patchItem = (item, field, rawValue) => {
    let next
    if (field === 'price') {
      const trimmed = String(rawValue ?? '').trim()
      next = trimmed === '' ? null : Number(trimmed)
      if (next !== null && (!Number.isInteger(next) || next < 0)) {
        toast.error('Invalid price', 'Enter a whole number of rupees, or leave it blank.')
        menu.reload()
        return
      }
      if (next === item.price) return
    } else {
      next = Boolean(rawValue)
      if (next === item[field]) return
    }
    const key = `${item.id}:${field}`
    if (priceBusy.has(key)) return
    setPriceBusy((prev) => new Set(prev).add(key))
    menu.setData((prev) =>
      (prev ?? []).map((row) => (row.id === item.id ? { ...row, [field]: next } : row))
    )
    apiPatch(`/api/admin/menu/${item.id}`, { [field]: next })
      .then(() => {
        if (field === 'available') {
          toast.success(`${item.name.en} ${next ? 'is back on the menu' : 'is hidden from the menu'}`)
        } else {
          toast.success(`${item.name.en} price ${next === null ? 'cleared' : `set to ₹${next}`}`)
        }
      })
      .catch((error) => {
        menu.setData((prev) =>
          (prev ?? []).map((row) => (row.id === item.id ? { ...row, [field]: item[field] } : row))
        )
        toast.error('Could not save the change', error.message)
      })
      .finally(() => {
        setPriceBusy((prev) => {
          const nextSet = new Set(prev)
          nextSet.delete(key)
          return nextSet
        })
      })
  }

  const toggleShowPrices = async (value) => {
    if (settingsBusy) return
    setSettingsBusy(true)
    settings.setData((prev) => ({ ...(prev ?? {}), showPrices: value }))
    try {
      await apiPut('/api/admin/settings', { settings: { showPrices: value } })
      toast.success(value ? 'Prices are now shown on the website' : 'Prices are hidden on the website')
    } catch (error) {
      settings.setData((prev) => ({ ...(prev ?? {}), showPrices: !value }))
      toast.error('Could not change price visibility', error.message)
    } finally { setSettingsBusy(false) }
  }

  const confirmDelete = async () => {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    try {
      await apiDelete(`/api/admin/menu/${deleting.id}`)
      toast.success(`${deleting.name.en} deleted`)
      setDeleting(null)
      menu.reload()
    } catch (error) {
      toast.error('Could not delete the dish', error.message)
      setDeleting(null)
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <section aria-labelledby="menu-heading">
      <div className="admin-menu-heading mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="menu-heading" className="font-display text-3xl font-semibold text-maroon">
            Menu management
          </h1>
          <p className="mt-0.5 text-xs text-mute">
            {items.length > 0 ? `${items.length} dishes in ${categories.length} categories` : 'No dishes yet'}
            {pricesBusy ? ' · saving…' : ''}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary admin-add-dish"
          onClick={() => openNew()}
          disabled={Boolean(editing)}
        >
          <Plus size={17} aria-hidden="true" /> Add new dish
        </button>
      </div>

      <div className="admin-menu-stats">
        <div><span>All dishes</span><strong>{items.length}</strong></div>
        <div><span>Available</span><strong>{availableCount}</strong></div>
        <div><span>Sold out</span><strong>{items.length - availableCount}</strong></div>
        <div><span>Featured</span><strong>{featuredCount}</strong></div>
      </div>
      {sampleCount > 0 ? <SampleBanner count={sampleCount} /> : null}

      {/* global price visibility switch */}
      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-ink">Show prices on website</p>
          <p className="text-xs text-mute">
            When off, the public menu shows no prices at all{settings.loading ? ' (loading…)' : ''}.
          </p>
        </div>
        <Switch
          checked={showPrices}
          onChange={toggleShowPrices}
          label="Show prices on the website"
          disabled={settings.loading || Boolean(settings.error) || settingsBusy}
        />
      </div>

      <div className="admin-menu-filters card mb-4">
        <label className="admin-search"><Search size={17} aria-hidden="true" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search dishes or Tamil names" aria-label="Search menu items" />{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search"><X size={16}/></button>}</label>
        <select className="input" aria-label="Filter by category" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="all">All categories</option>{categories.map(c => <option key={c} value={c}>{c}</option>)}</select>
        <select className="input" aria-label="Filter by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="available">Available</option><option value="soldout">Sold out</option><option value="featured">Featured</option><option value="sample">Sample data</option></select>
        <p className="admin-menu-results" aria-live="polite">{filteredItems.length} of {items.length} dishes</p>
      </div>
      {menu.loading && !menu.data ? (
        <div className="card p-4" aria-label="Loading the menu">
          <SkeletonRows rows={8} />
        </div>
      ) : menu.error ? (
        <ErrorState error={menu.error} onRetry={menu.reload} />
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={UtensilsCrossed}
            title="The menu is empty"
            hint="Add the first dish — group dishes with categories like tiffin, meals or sweets."
          />
          <div className="flex justify-center pb-5">
            <button type="button" className="btn btn-primary" onClick={() => openNew()}>
              <Plus size={15} aria-hidden="true" /> Add the first dish
            </button>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="card"><EmptyState icon={Search} title="No matching dishes" hint="Change the search or filters to find an item." /></div>
      ) : (
        <div className="flex flex-col gap-4">
          {[...grouped.entries()].map(([category, categoryItems]) => (
            <div key={category} className="card">
              <div className="admin-category-heading">
                <h2>{category} <span>({categoryItems.length})</span></h2>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => openNew(category)}><Plus size={13}/> Add to {category}</button>
              </div>
              <ul className="divide-y divide-sand/40">
                {categoryItems.map((item) => (
                  <MenuRow
                    key={item.id}
                    item={item}
                    onEdit={setEditing}
                    onDelete={setDeleting}
                    onPatch={patchItem}
                    busyFields={priceBusy}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {editing ? (
        <MenuDrawer
          key={editing.new ? `new-${editing.category}` : `edit-${editing.id}`}
          item={editing.new ? null : editing}
          initialCategory={editing.new ? editing.category : ''}
          initialSort={editing.new ? Math.max(-1, ...items.filter(x => x.category === editing.category).map(x => x.sort ?? 0)) + 1 : 0}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={saved => {
            menu.setData(prev => [...(prev ?? []).filter(row => row.id !== saved.id), saved].sort((a,b) => a.category.localeCompare(b.category) || a.sort - b.sort || a.id - b.id))
            setQuery(''); setCategoryFilter('all'); setStatusFilter('all')
            menu.reload()
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.name?.en ?? 'dish'}?`}
        message="This removes the dish from the website immediately. This cannot be undone."
        confirmLabel="Delete dish"
        tone="danger"
        busy={deleteBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </section>
  )
}
