import { useEffect, useMemo, useState } from 'react'
import { LanguageContext, dictionaries, readInitialLang } from './context'

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(readInitialLang)

  const setLang = (next) => {
    setLangState(next)
    try {
      localStorage.setItem('mrw-lang', next)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const value = useMemo(() => ({ lang, t: dictionaries[lang], setLang }), [lang])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
