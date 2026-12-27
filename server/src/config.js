/**
 * config.js — dependency-free environment loading + production guards.
 *
 * A tiny local .env loader (no dotenv dependency): reads server/.env if it
 * exists and fills in process.env WITHOUT overriding variables that are
 * already set in the environment.
 */
import fs from 'node:fs'

function loadDotEnv(fileUrl) {
  let raw
  try {
    raw = fs.readFileSync(fileUrl, 'utf8')
  } catch {
    return // no .env file — perfectly fine
  }
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#')) continue
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (!match) continue
    let value = match[2].trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (process.env[match[1]] === undefined) process.env[match[1]] = value
  }
}

loadDotEnv(new URL('../.env', import.meta.url))

export const config = {
  host: process.env.HOST || undefined,
  port: Number.parseInt(process.env.PORT ?? '4000', 10) || 4000,
  nodeEnv: process.env.NODE_ENV === 'production' ? 'production' : 'development',
  jwtSecret: process.env.JWT_SECRET ?? '',
  adminPasswordHash: process.env.ADMIN_PASSWORD_HASH ?? '',
  adminPassword: process.env.ADMIN_PASSWORD ?? '',
  dbPath: process.env.DB_PATH ?? './data/marudheeswara.db',
}

/**
 * The server REFUSES to start in production unless the secrets are in place.
 * In development we fail soft: an ephemeral random JWT secret is generated
 * per process and ADMIN_PASSWORD (if set) is hashed at boot.
 */
export function enforceProductionGuards(cfg = config) {
  if (cfg.nodeEnv !== 'production') return
  const problems = []
  if (!cfg.jwtSecret || cfg.jwtSecret.length < 32) {
    problems.push('JWT_SECRET is missing or shorter than 32 characters')
  }
  if (!cfg.adminPasswordHash && !cfg.adminPassword) {
    problems.push('ADMIN_PASSWORD or ADMIN_PASSWORD_HASH must be set')
  }
  if (problems.length > 0) {
    console.error('Refusing to start in production — fix these problems first:')
    for (const problem of problems) console.error(`  - ${problem}`)
    process.exit(1)
  }
}
