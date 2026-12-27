/**
 * seed.js — idempotent SAMPLE seed: settings (sample hours), 10 sample tables
 * (T1..T10, capacities 2,2,2,4,4,4,4,6,6,8) and the menu imported from the
 * site's data module (src/data/site.js — plain ESM, safe to import in Node).
 *
 * Usage: node seed.js [--fresh]
 *   --fresh  delete the DB file (and WAL/SHM sidecars) before seeding
 *
 * Re-running without --fresh never duplicates rows and never clobbers admin
 * edits: settings are INSERT OR IGNORE, tables/menu are only inserted when
 * their tables are empty. ALL seeded data is SAMPLE data.
 */
import { rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { menu } from '../src/data/site.js'
import { demoPromotions } from '../src/data/promotions.js'
import { sourcedReviews } from '../src/data/reviews.js'
import { DEFAULT_SETTINGS, dbFilePaths, openDb, resolveDbPath, withImmediateTransaction } from './src/db.js'
import { config } from './src/config.js'

/** 10 SAMPLE tables: T1..T10 with capacities 2,2,2,4,4,4,4,6,6,8. */
const SAMPLE_TABLES = [
  { label: 'T1', capacity: 2 },
  { label: 'T2', capacity: 2 },
  { label: 'T3', capacity: 2 },
  { label: 'T4', capacity: 4 },
  { label: 'T5', capacity: 4 },
  { label: 'T6', capacity: 4 },
  { label: 'T7', capacity: 4 },
  { label: 'T8', capacity: 6 },
  { label: 'T9', capacity: 6 },
  { label: 'T10', capacity: 8 },
]

/**
 * Seed an open database (idempotent). Returns row counts.
 * Settings use the SAMPLE defaults from db.js (Monday closed; Tuesday–Sunday
 * lunch 12:00–14:30 and dinner 19:00–22:00).
 */
export function seedDatabase(db) {
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
  const insertTable = db.prepare('INSERT INTO dining_tables (label, capacity, active) VALUES (?, ?, 1)')
  const insertMenuItem = db.prepare(`
    INSERT INTO menu_items
      (category, name_en, name_ta, description_en, description_ta, era, veg, price, available, featured, image, sort, sample)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `)

  withImmediateTransaction(db, () => {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      insertSetting.run(key, JSON.stringify(value))
    }
    // External reviews are sourced summaries. One-time import; never overwrite staff edits.
    const reviewSeed=db.prepare("INSERT OR IGNORE INTO app_meta (key) VALUES ('sourced-reviews-v1')").run().changes
    if(reviewSeed && db.prepare('SELECT COUNT(*) AS c FROM guest_reviews').get().c===0){
      const now=new Date().toISOString()
      const insertReview=db.prepare("INSERT INTO guest_reviews(author,rating,text_en,text_ta,source,source_url,is_summary,published,sort,created_at,updated_at) VALUES (?,?,?,?,?,?,1,1,?,?,?)")
      for(const r of sourcedReviews) insertReview.run(r.author,r.rating,r.text.en,r.text.ta,r.source,r.sourceUrl,r.sort,now,now)
    }
    // The marker prevents deleted sample banners from reappearing on restart.
    const seeded = db.prepare("INSERT OR IGNORE INTO app_meta (key) VALUES ('promotions-v1')").run().changes
    if (seeded && db.prepare('SELECT COUNT(*) AS c FROM promotions').get().c === 0) {
      const insert = db.prepare(`INSERT INTO promotions
        (title_en,title_ta,description_en,description_ta,category,kind,image_path,active,sort,sample)
        VALUES (?,?,?,?,?,?,?,1,?,1)`)
      for (const p of demoPromotions) insert.run(p.title.en,p.title.ta,p.description.en,p.description.ta,p.category==='dish'?'highlight':p.category==='occasion'?'event':p.category,['dish','occasion'].includes(p.category)?p.category:'',p.image,p.sort)
    }
    if (db.prepare('SELECT COUNT(*) AS c FROM dining_tables').get().c === 0) {
      for (const table of SAMPLE_TABLES) insertTable.run(table.label, table.capacity)
    }
    if (db.prepare('SELECT COUNT(*) AS c FROM menu_items').get().c === 0) {
      for (const category of menu) {
        let sort = 0
        for (const item of category.items) {
          insertMenuItem.run(
            category.id,
            item.name?.en ?? '',
            item.name?.ta ?? '',
            item.desc?.en ?? '',
            item.desc?.ta ?? '',
            item.era === 'contemporary' ? 'contemporary' : 'traditional',
            1, // pure-veg kitchen
            typeof item.price === 'number' ? item.price : null,
            item.available ? 1 : 0,
            0,
            '',
            sort++
          )
        }
      }
    }
  })

  return {
    settings: db.prepare('SELECT COUNT(*) AS c FROM settings').get().c,
    tables: db.prepare('SELECT COUNT(*) AS c FROM dining_tables').get().c,
    menuItems: db.prepare('SELECT COUNT(*) AS c FROM menu_items').get().c,
  }
}

function main() {
  const fresh = process.argv.includes('--fresh')
  const dbPath = resolveDbPath(config.dbPath)
  if (fresh) {
    for (const file of dbFilePaths(dbPath)) {
      try {
        rmSync(file, { force: true })
      } catch {
        // best effort — openDb below will recreate what it needs
      }
    }
    console.log(`Deleted existing database at ${dbPath}`)
  }
  const db = openDb(dbPath)
  const counts = seedDatabase(db)
  console.log(`Seeded ${dbPath}`)
  console.log(`  settings keys : ${counts.settings} (SAMPLE hours: Mon closed, Tue–Sun 12:00–14:30 & 19:00–22:00)`)
  console.log(`  tables        : ${counts.tables} (SAMPLE T1..T10, all active)`)
  console.log(`  menu items    : ${counts.menuItems} (SAMPLE, imported from src/data/site.js)`)
  db.close()
}

// Run as CLI (`node seed.js`), but not when imported (e.g. by the tests).
const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (invokedDirectly) main()
