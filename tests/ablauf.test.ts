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
let erika: string
let max: string

async function wert<T>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query<Record<string, unknown>>(sql, params)
  return Object.values(rows[0] ?? {})[0] as T
}
const anfragen = (person: string, email = 'erika.musterfrau@bundestag.de', doi = neuesToken()) =>
  db.query<{ ergebnis: string; abgeordnete_name: string }>('select * from teilnahme_anfragen($1, $2, $3)', [person, email, tokenHash(doi)])
const bestaetigen = (doi: string, sitzung = neuesToken()) =>
  wert<string>('select doi_bestaetigen($1, $2)', [tokenHash(doi), tokenHash(sitzung)])
const abgleichen = (liste: object[]) =>
  db.query<{ neu: number; aktualisiert: number; ausgeblendet: number }>('select * from abgeordnete_abgleichen($1)', [JSON.stringify(liste)])

/** Anfragen + bestätigen + Satz → liefert das Rückzugs-Token */
async function teilnehmen(person: string, email: string, satz = 'weil.') {
  const doi = neuesToken()
  const sitzung = neuesToken()
  const rueckzug = neuesToken()
  await anfragen(person, email, doi)
  assert.equal(await bestaetigen(doi, sitzung), 'ok')
  await db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(sitzung), satz, tokenHash(rueckzug)])
  return rueckzug
}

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
  await db.exec('delete from teilnahmen; delete from abgeordnete; delete from rate_limits;')
  await abgleichen([
    { vorname: 'Erika', nachname: 'Musterfrau', partei: 'SPD', fraktion: 'SPD', titel: 'Dr.' },
    { vorname: 'Max', nachname: 'Mustermann', partei: 'CDU', fraktion: 'CDU/CSU', titel: '' },
  ])
  erika = await wert<string>(`select id from abgeordnete where nachname = 'Musterfrau'`)
  max = await wert<string>(`select id from abgeordnete where nachname = 'Mustermann'`)
})

test('Liste aus dem Sheet: Name mit Titel, Abgleich legt an, aktualisiert und blendet aus', async () => {
  assert.equal(await wert(`select name from abgeordnete where id = $1`, [erika]), 'Dr. Erika Musterfrau')
  const { rows } = await abgleichen([
    { vorname: 'Erika', nachname: 'Musterfrau', partei: 'SPD', fraktion: 'SPD', titel: 'Prof. Dr.' },
    { vorname: 'Neu', nachname: 'Person', partei: 'Die Linke', fraktion: 'Die Linke', titel: '' },
  ])
  assert.deepEqual(rows[0], { neu: 1, aktualisiert: 1, ausgeblendet: 1 })
  assert.equal(await wert(`select name from abgeordnete where id = $1`, [erika]), 'Prof. Dr. Erika Musterfrau')
  assert.equal(await wert(`select aktiv from abgeordnete where id = $1`, [max]), false, 'nicht mehr in der Liste → ausgeblendet, nicht gelöscht')
  assert.equal((await anfragen(max, 'max.mustermann@bundestag.de')).rows[0].ergebnis, 'unbekannt')
})

test('Normaler Ablauf: Person wählen, Link bestätigen, Satz speichern — Name kommt aus der Liste', async () => {
  const doi = neuesToken()
  const sitzung = neuesToken()
  const { rows } = await anfragen(erika, 'erika.musterfrau@bundestag.de', doi)
  assert.deepEqual(rows[0], { ergebnis: 'ok', abgeordnete_name: 'Dr. Erika Musterfrau' })
  assert.equal(await bestaetigen(doi, sitzung), 'ok')
  assert.equal(await wert('select abgeordnete_name from sitzung_laden($1)', [tokenHash(sitzung)]), 'Dr. Erika Musterfrau')
  const e = await db.query<{ email: string }>('select * from satz_einreichen($1, $2, $3)', [tokenHash(sitzung), 'jedes Kind zählt.', tokenHash(neuesToken())])
  assert.equal(e.rows[0].email, 'erika.musterfrau@bundestag.de')
  assert.equal(await wert('select status from teilnahmen'), 'eingereicht')
})

test('Unbekannte Person wird abgelehnt', async () => {
  assert.equal((await anfragen('00000000-0000-0000-0000-000000000000')).rows[0].ergebnis, 'unbekannt')
})

test('Ein Name kann nur einmal belegt werden: wer zuerst bestätigt, gewinnt', async () => {
  const echt = neuesToken()
  const falsch = neuesToken()
  await anfragen(erika, 'erika.musterfrau@bundestag.de', echt)
  await anfragen(erika, 'jemand.anders@bundestag.de', falsch)
  assert.equal(await bestaetigen(falsch), 'ok')
  assert.equal(await bestaetigen(echt), 'ungueltig', 'offene Anmeldungen für die Person verfallen')
  assert.equal((await anfragen(erika, 'erika.musterfrau@bundestag.de')).rows[0].ergebnis, 'vergeben')
})

test('Nach Ablehnung durch die Admin ist der Name wieder frei', async () => {
  await teilnehmen(erika, 'jemand.anders@bundestag.de')
  await db.exec(`update teilnahmen set status = 'abgelehnt'`)
  assert.equal((await anfragen(erika, 'erika.musterfrau@bundestag.de')).rows[0].ergebnis, 'ok')
})

test('Erneute Anfrage mit derselben Adresse ersetzt die alte, offene', async () => {
  const alt = neuesToken()
  const neu = neuesToken()
  await anfragen(erika, 'erika.musterfrau@bundestag.de', alt)
  await anfragen(erika, 'Erika.Musterfrau@bundestag.de', neu)
  assert.equal(await bestaetigen(alt), 'ungueltig')
  assert.equal(await bestaetigen(neu), 'ok')
})

test('Mail-Link meldet erneut an, solange der Satz fehlt — danach nicht mehr', async () => {
  const doi = neuesToken()
  await anfragen(erika, 'erika.musterfrau@bundestag.de', doi)
  assert.equal(await bestaetigen(doi), 'ok')
  const zweite = neuesToken()
  assert.equal(await bestaetigen(doi, zweite), 'ok')
  await db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(zweite), 'weil.', tokenHash(neuesToken())])
  assert.equal(await bestaetigen(doi), 'erledigt')
})

test('Abgelaufener Mail-Link bestätigt nichts', async () => {
  const doi = neuesToken()
  await anfragen(erika, 'erika.musterfrau@bundestag.de', doi)
  await db.exec(`update teilnahmen set doi_ablauf = now() - interval '1 minute'`)
  assert.equal(await bestaetigen(doi), 'abgelaufen')
})

test('Satz ohne gültige Sitzung oder über 280 Zeichen wird nicht gespeichert; Original bleibt bei Korrektur', async () => {
  assert.equal((await db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(neuesToken()), 'weil.', tokenHash(neuesToken())])).rows.length, 0)
  const doi = neuesToken()
  const sitzung = neuesToken()
  await anfragen(erika, 'erika.musterfrau@bundestag.de', doi)
  await bestaetigen(doi, sitzung)
  await assert.rejects(db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(sitzung), 'a'.repeat(281), tokenHash(neuesToken())]))
  await db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(sitzung), 'Orginal.', tokenHash(neuesToken())])
  await db.exec(`update teilnahmen set satz = 'Original.'`)
  assert.equal(await wert('select satz_original from teilnahmen'), 'Orginal.')
})

test('Zurückziehen löscht Satz und E-Mail sofort aus der öffentlichen Liste', async () => {
  const rueckzug = await teilnehmen(erika, 'erika.musterfrau@bundestag.de')
  await db.exec(`update teilnahmen set status = 'freigegeben', entschieden_am = now()`)
  assert.equal(await wert('select count(*)::int from oeffentliche_stimmen()'), 1)
  assert.equal(await wert('select zurueckziehen($1)', [tokenHash(rueckzug)]), 'ok')
  assert.equal(await wert('select count(*)::int from oeffentliche_stimmen()'), 0)
  assert.equal(await wert('select email from teilnahmen'), null)
  assert.equal(await wert('select zurueckziehen($1)', [tokenHash(rueckzug)]), 'schon')
})

test('Rate-Limit: Grenze, Zeitfenster, nur prüfen zählt nicht', async () => {
  for (let i = 1; i <= 5; i++) assert.equal(await wert('select rate_limit($1, 5, 900)', ['x:a']), true, `Versuch ${i}`)
  assert.equal(await wert('select rate_limit($1, 5, 900)', ['x:a']), false)
  assert.equal(await wert('select rate_limit($1, 5, 900)', ['x:b']), true)
  for (let i = 0; i < 10; i++) assert.equal(await wert('select rate_limit_gesperrt($1, 10, 900)', ['x:c']), false)
  await db.exec(`update rate_limits set fenster_start = now() - interval '16 minutes' where schluessel = 'x:a'`)
  assert.equal(await wert('select rate_limit($1, 5, 900)', ['x:a']), true)
})

test('Aufräumen löscht nie bestätigte Anmeldungen nach Ablauf', async () => {
  await anfragen(erika, 'alt@bundestag.de')
  await db.exec(`update teilnahmen set doi_ablauf = now() - interval '3 days'`)
  await db.exec('select aufraeumen()')
  assert.equal(await wert('select count(*)::int from teilnahmen'), 0)
})

test('Admin: Übersicht und Personenliste; Versand-Reservierung nur einmal', async () => {
  await teilnehmen(erika, 'erika.musterfrau@bundestag.de')
  const { rows } = await db.query<Record<string, number>>('select * from admin_uebersicht()')
  assert.equal(rows[0].liste, 2)
  assert.equal(rows[0].wartet, 1)
  const p = await db.query<{ name: string; teilnahme_status: string | null }>('select name, teilnahme_status from admin_personen()')
  assert.deepEqual(p.rows.map((r) => r.teilnahme_status), ['eingereicht', null], 'sortiert nach Nachname')
  assert.equal(await wert('select versand_reservieren($1)', [max]), true)
  assert.equal(await wert('select versand_reservieren($1)', [max]), null)
})

test('Browser-Rollen kommen an keine Tabelle und keine Funktion', async () => {
  for (const rolle of ['anon', 'authenticated']) {
    await db.exec(`set role ${rolle}`)
    try {
      await assert.rejects(db.query('select * from abgeordnete'), `${rolle} darf abgeordnete nicht lesen`)
      await assert.rejects(db.query('select * from teilnahmen'))
      await assert.rejects(db.query(`select * from teilnahme_anfragen('00000000-0000-0000-0000-000000000000', 'b', 'c')`))
    } finally {
      await db.exec('reset role')
    }
  }
})
