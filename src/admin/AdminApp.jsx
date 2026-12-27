/**
 * AdminApp.jsx — the /admin bootstrap. Reached only through the lazy import
 * in main.jsx (pathname starts with /admin), so no site styles, Lenis, GSAP
 * or the 3D chunk ever load here. The session gate itself lives in
 * AdminRoot.jsx (kept component-only for fast refresh).
 */
import React from 'react'
import { createRoot } from 'react-dom/client'
import { ToastProvider } from './ToastProvider.jsx'
import { AdminRoot } from './AdminRoot.jsx'
import './admin.css'

// Runtime noindex (the admin is also excluded from robots.txt + sitemap).
document.title = 'Marudheeswara Staff'
const robotsMeta = document.createElement('meta')
robotsMeta.name = 'robots'
robotsMeta.content = 'noindex, nofollow'
document.head.appendChild(robotsMeta)

createRoot(document.getElementById('root')).render(
  <ToastProvider>
    <AdminRoot />
  </ToastProvider>
)
