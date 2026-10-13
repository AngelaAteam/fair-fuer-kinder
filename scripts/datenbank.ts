/**
 * Spielt Datenbank-Änderungen (supabase/migrations/*.sql) in das Supabase-
 * Projekt ein — direkt über die Supabase-Verwaltungsschnittstelle, ohne
 * Copy-Paste. Merkt sich, was schon eingespielt ist.
 *
 *   npm run db:migrieren          zeigt, was fehlt, und spielt es ein
 *   npm run db:migrieren -- --nur-zeigen
 *
 * Braucht in .env.local: SUPABASE_ACCESS_TOKEN, NEXT_PUBLIC_SUPABASE_URL
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const token = process.env.SUPABASE_ACCESS_TOKEN
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const ref = new URL(url || 'https://x.invalid').hostname.split('.')[0]
if (!token || !url) {
  console.log('SUPABASE_ACCESS_TOKEN oder NEXT_PUBLIC_SUPABASE_URL fehlt in .env.local.')
  process.exit(1)
}
const nurZeigen = process.argv.includes('--nur-zeigen')

async function sql<T = Record<string, unknown>>(query: string): Promise<T[]> {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ query }),
  })
  const text = await r.text()
  if (!r.ok) throw new Error(`Supabase antwortete ${r.status}: ${text.slice(0, 300)}`)
  return text ? (JSON.parse(text) as T[]) : []
}

// Gleiche Buchführung wie die offizielle Supabase-CLI
await sql(`
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (
    version text primary key, name text, statements text[]
  );`)

const erledigt = new Set(
  (await sql<{ version: string }>('select version from supabase_migrations.schema_migrations')).map((z) => z.version),
)
const ordner = path.join(process.cwd(), 'supabase/migrations')
const dateien = readdirSync(ordner).filter((d) => /^\d{4}_.+\.sql$/.test(d)).sort()

let neu = 0
for (const datei of dateien) {
  const version = datei.slice(0, 4)
  const name = datei.slice(5, -4)
  if (erledigt.has(version)) {
    console.log(`  ✓ ${datei}`)
    continue
  }
  neu++
  if (nurZeigen) {
    console.log(`  … ${datei} (fehlt noch)`)
    continue
  }
  const inhalt = readFileSync(path.join(ordner, datei), 'utf8')
  await sql(`begin;\n${inhalt}\n;insert into supabase_migrations.schema_migrations (version, name) values ('${version}', '${name}');\ncommit;`)
  console.log(`  ✓ ${datei} — eingespielt`)
}
console.log(neu ? (nurZeigen ? `\n${neu} Änderung(en) fehlen.` : `\n${neu} Änderung(en) eingespielt.`) : '\nDatenbank ist auf dem neuesten Stand.')
