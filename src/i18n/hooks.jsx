import { useContext } from 'react'
import { LanguageContext } from './context'

export function useLang() {
  return useContext(LanguageContext)
}

/** Pick a localized field: L({en:'…', ta:'…'}) */
export function useL() {
  const { lang } = useLang()
  return (field) => (field && typeof field === 'object' ? field[lang] || field.en : field)
}
