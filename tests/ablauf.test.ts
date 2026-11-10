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
const registrieren = (zitat = neuesToken(), name = 'Dr. Erika Musterfrau', email = 'erika.musterfrau@bundestag.de') =>
  wert<string>('select eintrag_anlegen($1, $2, $3, $4, $5)', [name, 'SPD', email, tokenHash(zitat), 'v2-2026-11-10'])
const zitat = (token: string, satz = 'jedes Kind zählt.') =>
  db.query<{ id: string; name: string }>('select * from zitat_speichern($1, $2)', [tokenHash(token), satz])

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
  await db.exec('delete from teilnahmen; delete from rate_limits; delete from admin_protokoll;')
})

test('Registrieren speichert sofort — ohne Zitat', async () => {
  const id = await registrieren()
  const { rows } = await db.query<Record<string, unknown>>('select status, name, partei, email, satz, im_sheet from teilnahmen where id = $1', [id])
  assert.deepEqual(rows[0], { status: 'eingereicht', name: 'Dr. Erika Musterfrau', partei: 'SPD', email: 'erika.musterfrau@bundestag.de', satz: null, im_sheet: false })
})

test('Zitat nachreichen: nur mit dem eigenen Schlüssel, nur einmal, nur innerhalb einer Stunde', async () => {
  const eigen = neuesToken()
  const id = await registrieren(eigen)
  assert.equal((await zitat(neuesToken())).rows.length, 0, 'fremder Schlüssel')
  const { rows } = await zitat(eigen)
  assert.deepEqual(rows[0], { id, name: 'Dr. Erika Musterfrau' })
  assert.equal(await wert('select satz from teilnahmen'), 'jedes Kind zählt.')
  assert.equal(await wert('select sheet_zitat_offen from teilnahmen'), true, 'muss ins Sheet nachgetragen werden')
  assert.equal((await zitat(eigen, 'noch mal')).rows.length, 0, 'nur einmal')

  const spaet = neuesToken()
  await registrieren(spaet, 'Max Mustermann', 'max@bundestag.de')
  await db.exec(`update teilnahmen set zitat_ablauf = now() - interval '1 minute' where name = 'Max Mustermann'`)
  assert.equal((await zitat(spaet)).rows.length, 0, 'abgelaufen')
})

test('Zitat über 280 Zeichen wird abgelehnt', async () => {
  const t = neuesToken()
  await registrieren(t)
  await assert.rejects(zitat(t, 'x'.repeat(281)))
})

test('Gleicher Name mehrfach erlaubt — wir sammeln, geprüft wird vor der Veröffentlichung', async () => {
  await registrieren()
  await registrieren(neuesToken(), 'Dr. Erika Musterfrau', 'jemand@gmail.com')
  assert.equal(await wert(`select count(*)::int from teilnahmen`), 2)
})

test('Freigaben aus dem Sheet: ja → öffentlich (mit oder ohne Zitat), nein → abgelehnt', async () => {
  const t1 = neuesToken()
  const id1 = await registrieren(t1)
  const id2 = await registrieren(neuesToken(), 'Max Mustermann', 'max@bundestag.de')
  const id3 = await registrieren(neuesToken(), 'Anna Beispiel', 'anna@bundestag.de')
  await zitat(t1)
  const { rows } = await db.query<{ freigegeben: number; abgelehnt: number }>('select * from freigaben_uebernehmen($1)', [
    JSON.stringify([{ id: id1, freigeben: true }, { id: id2, freigeben: true }, { id: id3, freigeben: false }]),
  ])
  assert.deepEqual(rows[0], { freigegeben: 2, abgelehnt: 1 })
  const oeffentlich = await db.query<{ name: string; satz: string | null }>('select name, satz from oeffentliche_stimmen()')
  assert.deepEqual(oeffentlich.rows, [
    { name: 'Dr. Erika Musterfrau', satz: 'jedes Kind zählt.' },
    { name: 'Max Mustermann', satz: null },
  ])
  await db.query('select * from freigaben_uebernehmen($1)', [JSON.stringify([{ id: id2, freigeben: false }])])
  assert.equal(await wert('select count(*)::int from oeffentliche_stimmen()'), 1, 'Meinung geändert: ja → nein')
})

test('Löschen auf Wunsch: alles Persönliche sofort weg, auch fürs Sheet vorgemerkt', async () => {
  const t = neuesToken()
  const id = await registrieren(t)
  await zitat(t)
  await db.exec(`update teilnahmen set im_sheet = true, sheet_zitat_offen = false, status = 'freigegeben'`)
  await db.query(`insert into admin_protokoll (admin, aktion, ziel, details) values ('a', 'eintrag_korrigiert', $1, '{"vorher":"x"}')`, [id])
  assert.equal(await wert('select eintrag_loeschen($1)', [id]), true)
  assert.equal(await wert('select count(*)::int from admin_protokoll where ziel = $1 and details is not null', [id]), 0, 'Zitat auch aus dem Protokoll')
  const nachweis = await db.query<Record<string, unknown>>('select einwilligung_version, einwilligung_am is not null as am, zitat_am is not null as zitat from teilnahmen')
  assert.deepEqual(nachweis.rows[0], { einwilligung_version: 'v2-2026-11-10', am: true, zitat: true }, 'Nachweis ohne Personenbezug bleibt')
  const { rows } = await db.query<Record<string, unknown>>('select status, name, partei, email, satz, satz_original, sheet_loeschen_offen from teilnahmen')
  assert.deepEqual(rows[0], { status: 'geloescht', name: null, partei: null, email: null, satz: null, satz_original: null, sheet_loeschen_offen: true })
  assert.equal(await wert('select count(*)::int from oeffentliche_stimmen()'), 0)
  assert.equal(await wert('select eintrag_loeschen($1)', [id]), false, 'schon gelöscht')
})

test('Übersicht zählt Einträge, Zitate und was noch ins Sheet muss', async () => {
  const t = neuesToken()
  await registrieren(t)
  await registrieren(neuesToken(), 'Max Mustermann', 'max@bundestag.de')
  await zitat(t)
  await db.exec(`update teilnahmen set im_sheet = true where name = 'Max Mustermann'`)
  const { rows } = await db.query<Record<string, number>>('select * from admin_uebersicht()')
  assert.deepEqual(rows[0], { eingereicht: 2, mit_zitat: 1, freigegeben: 0, abgelehnt: 0, geloescht: 0, nicht_im_sheet: 1 })
})

test('Aufräumen entfernt abgelaufene Zitat-Schlüssel, Einträge bleiben', async () => {
  await registrieren()
  await db.exec(`update teilnahmen set zitat_ablauf = now() - interval '1 minute'`)
  await db.exec('select aufraeumen()')
  assert.equal(await wert('select zitat_hash from teilnahmen'), null)
  assert.equal(await wert('select count(*)::int from teilnahmen'), 1)
})

test('Zähler: nur freigegebene Einträge, pro Partei, ohne Namen', async () => {
  const a = await registrieren()
  const b = await registrieren(neuesToken(), 'Max Mustermann', 'max@bundestag.de')
  await registrieren(neuesToken(), 'Eva Beispiel', 'eva@bundestag.de')
  await db.query(`update teilnahmen set status = 'freigegeben' where id = any($1)`, [[a, b]])
  await db.query(`update teilnahmen set partei = 'CDU' where id = $1`, [b])
  const { rows } = await db.query<Record<string, unknown>>('select * from stimmen_zaehlen()')
  assert.deepEqual(rows, [{ partei: 'CDU', anzahl: 1 }, { partei: 'SPD', anzahl: 1 }])
  assert.equal(await wert('select eintrag_loeschen($1)', [b]), true)
  assert.equal(await wert('select count(*)::int from stimmen_zaehlen()'), 1, 'Gelöschte zählen nicht')
})

test('Aufräumen löscht Zähler nach 2 Stunden', async () => {
  await db.exec(`insert into rate_limits (schluessel, fenster_start, anzahl) values ('alt', now() - interval '3 hours', 1), ('neu', now() - interval '30 minutes', 1)`)
  await db.exec('select aufraeumen()')
  const { rows } = await db.query<{ schluessel: string }>('select schluessel from rate_limits')
  assert.deepEqual(rows.map((r) => r.schluessel), ['neu'])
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
      await assert.rejects(db.query(`select eintrag_anlegen('a', 'b', 'c@d.de', 'e', 'v')`))
      await assert.rejects(db.query(`select * from freigaben_uebernehmen('[]')`))
      await assert.rejects(db.query('select * from stimmen_zaehlen()'))
    } finally {
      await db.exec('reset role')
    }
  }
})
