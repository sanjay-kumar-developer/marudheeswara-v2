/**
 * MenuDrawer.jsx — add / edit a dish (EN + TA names & descriptions, era,
 * price, availability, featured, image URL, sort). Create posts the whole
 * item; edit patches the editable fields.
 */
import { useState } from 'react'
import { ImageOff, UtensilsCrossed } from 'lucide-react'
import { apiPatch, apiPost, issueLines } from './api.js'
import { useToast } from './useToast.js'
import { Drawer, Spinner, Switch } from './ui.jsx'

function FieldError({ message }) {
  if (!message) return null
  return <p className="mt-1 text-xs font-semibold text-kumkum">{message}</p>
}

function parsePrice(raw) {
  const trimmed = String(raw ?? '').trim()
  if (trimmed === '') return null
  const value = Number(trimmed)
  return Number.isInteger(value) && value >= 0 ? value : NaN
}

export function MenuDrawer({ item, categories, initialCategory = '', initialSort = 0, onClose, onSaved }) {
  const toast = useToast()
  const isEdit = Boolean(item?.id)

  const [category, setCategory] = useState(() => item?.category ?? initialCategory)
  const [nameEn, setNameEn] = useState(() => item?.name?.en ?? '')
  const [nameTa, setNameTa] = useState(() => item?.name?.ta ?? '')
  const [descEn, setDescEn] = useState(() => item?.description?.en ?? '')
  const [descTa, setDescTa] = useState(() => item?.description?.ta ?? '')
  const [era, setEra] = useState(() => item?.era ?? 'traditional')
  const [veg, setVeg] = useState(() => item?.veg ?? true)
  const [price, setPrice] = useState(() => (item?.price === null || item?.price === undefined ? '' : String(item.price)))
  const [available, setAvailable] = useState(() => item?.available ?? true)
  const [sample, setSample] = useState(item?.sample ?? false)
  const [featured, setFeatured] = useState(() => item?.featured ?? false)
  const [image, setImage] = useState(() => item?.image ?? '')
  const [sort, setSort] = useState(() => String(item?.sort ?? initialSort))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [brokenImage, setBrokenImage] = useState(false)

  const priceValue = parsePrice(price)

  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    const nextErrors = {}
    if (category.trim() === '') nextErrors.category = 'Category is required.'
    if (nameEn.trim() === '') nextErrors.nameEn = 'The English name is required.'
    if (Number.isNaN(priceValue)) nextErrors.price = 'Enter a whole number of rupees, or leave blank for no price.'
    if (image.trim() && !/^https:\/\//i.test(image.trim()) && !/^\/images\/[a-z0-9_./-]+$/i.test(image.trim())) nextErrors.image = 'Use an HTTPS image URL or a local /images/ path.'
    if (!/^\d+$/.test(sort) || Number(sort) < 0) nextErrors.sort = 'Sort order must be 0 or more.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      toast.error('Check the form', 'Some fields need attention before saving.')
      return
    }

    const payload = {
      category: category.trim(),
      name_en: nameEn.trim(),
      name_ta: nameTa.trim(),
      description_en: descEn.trim(),
      description_ta: descTa.trim(),
      era,
      veg,
      price: priceValue,
      available,
      featured,
      sample,
      image: image.trim(),
      sort: Number(sort),
    }

    setBusy(true)
    setFormError('')
    try {
      let saved
      if (isEdit) {
        saved = await apiPatch(`/api/admin/menu/${item.id}`, payload)
        toast.success(`${saved.name.en} updated`)
      } else {
        saved = await apiPost('/api/admin/menu', payload)
        toast.success(`${saved.name.en} added to ${saved.category}`)
      }
      onSaved(saved)
      onClose()
    } catch (error) {
      const issues = issueLines(error)
      if (error.status === 400 && issues.length > 0) {
        const mapped = {}
        for (const line of issues) {
          const [path, ...rest] = line.split(': ')
          const message = rest.join(': ') || line
          if (['category', 'name_en', 'name_ta', 'description_en', 'description_ta', 'era', 'price', 'image', 'sort'].includes(path)) {
            mapped[({ name_en: 'nameEn', name_ta: 'nameTa', description_en: 'descEn', description_ta: 'descTa' })[path] ?? path] = message
          } else {
            setFormError(line)
          }
        }
        setErrors((prev) => ({ ...prev, ...mapped }))
        toast.error('Could not save', 'Some fields need attention.')
      } else {
        setFormError(error.message)
        toast.error('Could not save the dish', error.message)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer
      open
      wide
      onClose={() => { if (!busy) onClose() }}
      title={isEdit ? `Edit ${item.name.en}` : 'Add a new menu item'}
      footer={
        <>
          <button type="button" className="btn btn-outline flex-1 sm:flex-none" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button type="submit" form="menu-form" className="btn btn-primary flex-1 sm:flex-none" disabled={busy}>
            {busy ? <Spinner /> : <UtensilsCrossed size={15} aria-hidden="true" />}
            {busy ? 'Saving…' : isEdit ? 'Save dish' : 'Add dish'}
          </button>
        </>
      }
    >
      <form id="menu-form" className="flex flex-col gap-4" onSubmit={submit} noValidate>
        {formError ? (
          <p role="alert" className="rounded-lg border border-kumkum/40 bg-kumkum/10 px-3 py-2 text-sm font-semibold text-kumkum">
            {formError}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="dish-category">
              Category *
            </label>
            <input
              id="dish-category"
              type="text"
              required
              className="input"
              list="dish-categories"
              placeholder="tiffin / meals / dosa…"
              value={category}
              maxLength={40}
              aria-invalid={errors.category ? 'true' : 'false'}
              onChange={(event) => setCategory(event.target.value)}
            />
            <datalist id="dish-categories">
              {categories.map((value) => (
                <option key={value} value={value} />
              ))}
            </datalist>
            <FieldError message={errors.category} />
          </div>
          <div>
            <label className="label" htmlFor="dish-era">
              Era
            </label>
            <select id="dish-era" className="input" value={era} onChange={(event) => setEra(event.target.value)}>
              <option value="traditional">Traditional</option>
              <option value="contemporary">Contemporary</option>
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="dish-name-en">
            Name (English) *
          </label>
          <input
            id="dish-name-en"
            type="text"
            required
            className="input"
            value={nameEn}
            maxLength={120}
            aria-invalid={errors.nameEn ? 'true' : 'false'}
            onChange={(event) => setNameEn(event.target.value)}
          />
          <FieldError message={errors.nameEn} />
        </div>

        <div>
          <label className="label" htmlFor="dish-name-ta">
            Name (Tamil)
          </label>
          <input
            id="dish-name-ta"
            type="text"
            className="input"
            lang="ta"
            value={nameTa}
            maxLength={240}
            onChange={(event) => setNameTa(event.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="dish-desc-en">
            Description (English)
          </label>
          <textarea
            id="dish-desc-en"
            className="input min-h-16 py-2"
            rows={2}
            maxLength={600}
            value={descEn}
            onChange={(event) => setDescEn(event.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="dish-desc-ta">
            Description (Tamil)
          </label>
          <textarea
            id="dish-desc-ta"
            className="input min-h-16 py-2"
            lang="ta"
            rows={2}
            maxLength={600}
            value={descTa}
            onChange={(event) => setDescTa(event.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="dish-price">
              Price (₹, blank = none)
            </label>
            <input
              id="dish-price"
              type="number"
              inputMode="numeric"
              min={0}
              className="input"
              value={price}
              aria-invalid={errors.price ? 'true' : 'false'}
              onChange={(event) => setPrice(event.target.value)}
            />
            <FieldError message={errors.price} />
          </div>
          <div>
            <label className="label" htmlFor="dish-sort">
              Sort order
            </label>
            <input
              id="dish-sort"
              type="number"
              inputMode="numeric"
              min={0}
              className="input"
              value={sort}
              aria-invalid={errors.sort ? 'true' : 'false'}
              onChange={(event) => setSort(event.target.value)}
            />
            <FieldError message={errors.sort} />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="dish-image">
            Image URL
          </label>
          <input
            id="dish-image"
            type="text"
            className="input"
            placeholder="/images/dish.webp or https://… (optional)"
            value={image}
            maxLength={500}
            onChange={(event) => {
              setImage(event.target.value)
              setBrokenImage(false)
            }}
          />
          <FieldError message={errors.image} />
          <p className="mt-1 text-xs text-mute">Optional. Use a verified HTTPS photo or a local image path.</p>
          {image && !brokenImage && !errors.image ? (
            <img
              src={image}
              alt=""
              className="mt-2 h-24 w-full rounded-lg border border-sand/70 object-cover"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setBrokenImage(true)}
            />
          ) : null}
          {image && brokenImage ? (
            <p className="mt-1 flex items-center gap-1 text-xs text-kumkum">
              <ImageOff size={13} aria-hidden="true" /> This URL did not load — check it before saving.
            </p>
          ) : null}
        </div>

        <fieldset className="flex flex-col gap-3 rounded-lg border border-sand/70 px-3 py-3">
          <legend className="sr-only">Visibility</legend>
          {item?.sample && <div className="flex items-center justify-between gap-3"><label htmlFor="dish-confirmed" className="text-sm font-semibold text-ink">Verified restaurant item<span className="block text-xs font-normal text-mute">Turn on after confirming the real menu details.</span></label><Switch id="dish-confirmed" checked={!sample} onChange={value => setSample(!value)} label="Verified restaurant item" /></div>}
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="dish-available" className="text-sm font-semibold text-ink">
              Available
              <span className="block text-xs font-normal text-mute">Guests can add the dish to their order</span>
            </label>
            <Switch id="dish-available" checked={available} onChange={setAvailable} label="Dish is available" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="dish-featured" className="text-sm font-semibold text-ink">
              Featured
              <span className="block text-xs font-normal text-mute">Shown in the signature dishes collection</span>
            </label>
            <Switch id="dish-featured" checked={featured} onChange={setFeatured} label="Dish is featured" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="dish-veg" className="text-sm font-semibold text-ink">
              Pure veg
            </label>
            <Switch id="dish-veg" checked={veg} onChange={setVeg} label="Dish is pure vegetarian" />
          </div>
        </fieldset>
      </form>
    </Drawer>
  )
}
