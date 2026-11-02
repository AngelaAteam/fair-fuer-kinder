/**
 * Prüft den ganzen Ablauf in einer echten Postgres-Datenbank im Arbeitsspeicher (PGlite),
 * mit genau den Migrationen, die auch in Supabase laufen.
 *
 *   npm test
 */
import { test, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { neuesToken, tokenHash } from '../src/lib/tokens.ts'

const db = new PGlite()

async function wert<T>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query<Record<string, unknown>>(sql, params)
  return Object.values(rows[0] ?? {})[0] as T
}
const anlegen = (doi = neuesToken(), name = 'Dr. Erika Musterfrau', email = 'erika.musterfrau@bundestag.de') =>
  wert<string>('select eintrag_anlegen($1, $2, $3, $4, $5)', [name, 'SPD', email, 'jedes Kind zählt.', tokenHash(doi)])
const bestaetigen = (doi: string, rueckzug = neuesToken()) =>
  db.query<{ ergebnis: string; id: string | null; name: string | null; email: string | null }>('select * from eintrag_bestaetigen($1, $2)', [
    tokenHash(doi),
    tokenHash(rueckzug),
  ])

before(async () => {
  // Rollen, die es in Supabase gibt
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated;`)
  const ordner = new URL('../supabase/migrations/', import.meta.url)
  for (const datei of readdirSync(ordner).filter((d) => d.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(new URL(datei, ordner), 'utf8'))
  }
})

beforeEach(async () => {
  await db.exec('delete from teilnahmen; delete from rate_limits;')
})

test('Eintragen → Mail-Link bestätigen → eingereicht; erst dann zählt der Eintrag', async () => {
  const doi = neuesToken()
  const id = await anlegen(doi)
  assert.equal(await wert('select status from teilnahmen'), 'unbestaetigt')
  const { rows } = await bestaetigen(doi)
  assert.equal(rows[0].ergebnis, 'ok')
  assert.equal(rows[0].id, id)
  assert.equal(rows[0].name, 'Dr. Erika Musterfrau')
  assert.equal(await wert('select status from teilnahmen'), 'eingereicht')
})

test('Link zweimal anklicken: beim zweiten Mal „erledigt“; falscher Link „ungueltig“', async () => {
  const doi = neuesToken()
  await anlegen(doi)
  await bestaetigen(doi)
  assert.equal((await bestaetigen(doi)).rows[0].ergebnis, 'erledigt')
  assert.equal((await bestaetigen(neuesToken())).rows[0].ergebnis, 'ungueltig')
})

test('Abgelaufener Link bestätigt nichts', async () => {
  const doi = neuesToken()
  await anlegen(doi)
  await db.exec(`update teilnahmen set doi_ablauf = now() - interval '1 minute'`)
  assert.equal((await bestaetigen(doi)).rows[0].ergebnis, 'abgelaufen')
  assert.equal(await wert('select status from teilnahmen'), 'unbestaetigt')
})

test('Gleicher Name mehrfach erlaubt — wir sammeln, geprüft wird vor der Veröffentlichung', async () => {
  const a = neuesToken()
  const b = neuesToken()
  await anlegen(a)
  await anlegen(b, 'Dr. Erika Musterfrau', 'jemand@gmail.com')
  assert.equal((await bestaetigen(a)).rows[0].ergebnis, 'ok')
  assert.equal((await bestaetigen(b)).rows[0].ergebnis, 'ok')
  assert.equal(await wert(`select count(*)::int from teilnahmen where status = 'eingereicht'`), 2)
})

test('Satz über 280 Zeichen wird abgelehnt', async () => {
  await assert.rejects(db.query('select eintrag_anlegen($1, $2, $3, $4, $5)', ['A', 'SPD', 'a@b.de', 'x'.repeat(281), 'h']))
})

test('Freigaben aus dem Sheet: ja → öffentlich, nein → abgelehnt, unbestätigte bleiben unberührt', async () => {
  const d1 = neuesToken()
  const d2 = neuesToken()
  const id1 = await anlegen(d1)
  const id2 = await anlegen(d2, 'Max Mustermann', 'max@bundestag.de')
  const id3 = await anlegen()
  await bestaetigen(d1)
  await bestaetigen(d2)
  const { rows } = await db.query<{ freigegeben: number; abgelehnt: number }>('select * from freigaben_uebernehmen($1)', [
    JSON.stringify([{ id: id1, freigeben: true }, { id: id2, freigeben: false }, { id: id3, freigeben: true }]),
  ])
  assert.deepEqual(rows[0], { freigegeben: 1, abgelehnt: 1 })
  assert.deepEqual((await db.query<{ name: string }>('select name from oeffentliche_stimmen()')).rows.map((r) => r.name), ['Dr. Erika Musterfrau'])
  assert.equal(await wert('select status from teilnahmen where id = $1', [id3]), 'unbestaetigt')
  // Meinung geändert: nein → ja
  await db.query('select * from freigaben_uebernehmen($1)', [JSON.stringify([{ id: id2, freigeben: true }])])
  assert.equal(await wert('select count(*)::int from oeffentliche_stimmen()'), 2)
})

test('Zurückziehen löscht alles Persönliche sofort und merkt sich, dass es auch im Sheet weg muss', async () => {
  const doi = neuesToken()
  const rueckzug = neuesToken()
  await anlegen(doi)
  await bestaetigen(doi, rueckzug)
  await db.exec(`update teilnahmen set im_sheet = true, status = 'freigegeben'`)
  assert.equal(await wert('select ergebnis from zurueckziehen($1)', [tokenHash(rueckzug)]), 'ok')
  const { rows } = await db.query<Record<string, unknown>>('select name, partei, email, satz, satz_original, sheet_rueckzug_offen from teilnahmen')
  assert.deepEqual(rows[0], { name: null, partei: null, email: null, satz: null, satz_original: null, sheet_rueckzug_offen: true })
  assert.equal(await wert('select count(*)::int from oeffentliche_stimmen()'), 0)
  assert.equal(await wert('select ergebnis from zurueckziehen($1)', [tokenHash(rueckzug)]), 'schon')
  assert.equal(await wert('select ergebnis from zurueckziehen($1)', [tokenHash(neuesToken())]), 'ungueltig')
})

test('Übersicht zählt, was noch nicht im Sheet ist', async () => {
  const doi = neuesToken()
  await anlegen(doi)
  await anlegen()
  await bestaetigen(doi)
  const { rows } = await db.query<Record<string, number>>('select * from admin_uebersicht()')
  assert.deepEqual(rows[0], { unbestaetigt: 1, eingereicht: 1, freigegeben: 0, abgelehnt: 0, zurueckgezogen: 0, nicht_im_sheet: 1 })
})

test('Aufräumen löscht nie bestätigte Einträge (mit Satz und Adresse) nach Ablauf', async () => {
  await anlegen()
  await db.exec(`update teilnahmen set doi_ablauf = now() - interval '3 days'`)
  await db.exec('select aufraeumen()')
  assert.equal(await wert('select count(*)::int from teilnahmen'), 0)
})

test('Rate-Limit: Grenze, Zeitfenster, nur prüfen zählt nicht', async () => {
  for (let i = 1; i <= 5; i++) assert.equal(await wert('select rate_limit($1, 5, 900)', ['x:a']), true, `Versuch ${i}`)
  assert.equal(await wert('select rate_limit($1, 5, 900)', ['x:a']), false)
  assert.equal(await wert('select rate_limit($1, 5, 900)', ['x:b']), true)
  for (let i = 0; i < 10; i++) assert.equal(await wert('select rate_limit_gesperrt($1, 10, 900)', ['x:c']), false)
  await db.exec(`update rate_limits set fenster_start = now() - interval '16 minutes' where schluessel = 'x:a'`)
  assert.equal(await wert('select rate_limit($1, 5, 900)', ['x:a']), true)
})

test('Browser-Rollen kommen an keine Tabelle und keine Funktion', async () => {
  for (const rolle of ['anon', 'authenticated']) {
    await db.exec(`set role ${rolle}`)
    try {
      await assert.rejects(db.query('select * from teilnahmen'), `${rolle} darf teilnahmen nicht lesen`)
      await assert.rejects(db.query(`select eintrag_anlegen('a', 'b', 'c@d.de', 'e', 'f')`))
      await assert.rejects(db.query(`select * from freigaben_uebernehmen('[]')`))
    } finally {
      await db.exec('reset role')
    }
  }
})
