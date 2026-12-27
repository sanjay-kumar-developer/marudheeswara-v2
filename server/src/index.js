/**
 * index.js — the ONE deployable Node service.
 *
 * Dev (no dist/): just the API on PORT (4000); Vite proxies /api here.
 * Prod ("npm start" after "npm run build"): express.static(dist/) with an
 * SPA fallback — GET requests that are not /api/* and match no static file
 * get dist/index.html (covers / and /admin/*).
 */
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import compression from 'compression'
import { config, enforceProductionGuards } from './config.js'
import { createApp } from './app.js'

enforceProductionGuards(config)

const app = createApp()

/* gzip the static bundle on the wire (JS/CSS/JSON) — a production basic,
   and what keeps the transfer sizes honest in audits */
app.use(compression())

const distDir = path.resolve(import.meta.dirname, '../../dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) return next()
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    return res.sendFile(path.join(distDir, 'index.html'))
  })
  console.log(`Serving static site from ${distDir}`)
} else {
  console.log('No dist/ folder found — API-only mode (run "npm run dev" in the site root for HMR).')
}

const server = app.listen(config.port, config.host, () => {
  console.log(`Marudheeswara server listening on http://localhost:${config.port} (${config.nodeEnv})`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 2000).unref()
  })
}
