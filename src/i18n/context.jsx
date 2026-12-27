import { createContext } from 'react'
import { en } from './en'
import { ta } from './ta'

/* Dictionaries and the language context. No components live here, so React
   fast-refresh stays clean around the provider (v6 A5). */

const dictionaries = { en, ta }

export const STORAGE_KEY = 'mrw-lang'

export const LanguageContext = createContext({ lang: 'en', t: en, setLang: () => {} })

export function readInitialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'ta') return saved
  } catch {
    /* private mode etc. */
  }
  return 'en'
}

export { dictionaries }
