import { useContext } from 'react'
import { SiteDataContext } from './siteDataContext'

/** Live site data (config + menu) with full v5 static fallback. */
export function useSiteData() {
  const ctx = useContext(SiteDataContext)
  if (!ctx) throw new Error('useSiteData must be used inside <SiteDataProvider>')
  return ctx
}
