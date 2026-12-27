import { createContext } from 'react'

/** The live site-data context (config + menu from the API, with v5 static
 *  fallback). The provider lives in SiteDataProvider.jsx, the hook in
 *  useSiteData.js — one export kind per module keeps fast-refresh clean. */
export const SiteDataContext = createContext(null)
