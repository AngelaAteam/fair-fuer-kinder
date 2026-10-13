/**
 * Prüft den ganzen Code-Ablauf in einer echten Postgres-Datenbank im Arbeitsspeicher (PGlite),
 * mit genau den Migrationen, die auch in Supabase laufen.
 *
 *   npm test
 */
import { test, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { codeHash, neuerCode, neuesToken, tokenHash } from '../src/lib/codes.ts'

const db = new PGlite()
const GEHEIM = 'x'.repeat(64)
let code: string
let personId: string

async function wert<T>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query<Record<string, unknown>>(sql, params)
  return Object.values(rows[0] ?? {})[0] as T
}
const einreichen = (c: string, email = 'erika@example.com', doi = neuesToken()) =>
  db.query<{ teilnahme_id: string; abgeordnete_name: string }>('select * from code_einreichen($1, $2, $3)', [
    codeHash(c, GEHEIM), email, tokenHash(doi),
  ])
const bestaetigen = (doi: string, sitzung = neuesToken()) =>
  wert<string>('select doi_bestaetigen($1, $2)', [tokenHash(doi), tokenHash(sitzung)])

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
  await db.exec('delete from teilnahmen; delete from codes; delete from abgeordnete; delete from rate_limits; delete from code_anfragen;')
  personId = await wert<string>(`insert into abgeordnete (name, partei) values ('Erika Musterfrau', 'Beispielpartei') returning id`)
  code = neuerCode()
  await db.query('insert into codes (abgeordnete_id, code_hash) values ($1, $2)', [personId, codeHash(code, GEHEIM)])
})

test('richtiger Code: Mail-Link bestätigen, Satz speichern, Name kommt aus dem Code', async () => {
  const doi = neuesToken()
  const { rows } = await einreichen(code, 'erika@example.com', doi)
  assert.equal(rows[0].abgeordnete_name, 'Erika Musterfrau')
  assert.equal(await wert('select status from codes'), 'aktiv', 'vor dem Klick auf den Link noch nicht eingelöst')

  const sitzung = neuesToken()
  assert.equal(await bestaetigen(doi, sitzung), 'ok')
  assert.equal(await wert('select status from codes'), 'eingeloest')
  assert.equal(await wert('select abgeordnete_name from sitzung_laden($1)', [tokenHash(sitzung)]), 'Erika Musterfrau')

  const eintrag = await db.query<{ email: string; abgeordnete_name: string }>('select * from satz_einreichen($1, $2, $3)', [
    tokenHash(sitzung), 'jedes Kind gleich viel wert ist.', tokenHash(neuesToken()),
  ])
  assert.deepEqual(eintrag.rows[0], { email: 'erika@example.com', abgeordnete_name: 'Erika Musterfrau' })
  assert.equal(await wert('select status from teilnahmen'), 'eingereicht')
  assert.equal((await db.query('select * from sitzung_laden($1)', [tokenHash(sitzung)])).rows.length, 0, 'Sitzung danach beendet')
})

test('falscher Code wird abgelehnt', async () => {
  assert.equal((await einreichen(neuerCode())).rows.length, 0)
  assert.equal(await wert('select count(*)::int from teilnahmen'), 0)
})

test('Code doppelt einlösen geht nicht', async () => {
  const doi = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  assert.equal(await bestaetigen(doi), 'ok')
  assert.equal((await einreichen(code, 'jemand-anders@example.com')).rows.length, 0, 'eingelöster Code ist gesperrt')
})

test('zwei offene Bestätigungen für denselben Code: nur die neueste zählt', async () => {
  const alt = neuesToken()
  const neu = neuesToken()
  await einreichen(code, 'alt@example.com', alt)
  await einreichen(code, 'neu@example.com', neu)
  assert.equal(await bestaetigen(alt), 'ungueltig')
  assert.equal(await bestaetigen(neu), 'ok')
  assert.equal(await wert('select email from teilnahmen'), 'neu@example.com')
})

test('Mail-Link meldet erneut an, solange der Satz fehlt — danach nicht mehr', async () => {
  const doi = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  assert.equal(await bestaetigen(doi), 'ok')
  const zweite = neuesToken()
  assert.equal(await bestaetigen(doi, zweite), 'ok', 'z. B. nach geschlossenem Browser')
  await db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(zweite), 'weil.', tokenHash(neuesToken())])
  assert.equal(await bestaetigen(doi), 'erledigt')
})

test('abgelaufener Mail-Link löst nichts ein', async () => {
  const doi = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  await db.exec(`update teilnahmen set doi_ablauf = now() - interval '1 minute'`)
  assert.equal(await bestaetigen(doi), 'abgelaufen')
  assert.equal(await wert('select status from codes'), 'aktiv')
})

test('widerrufener Code: weder einreichen noch bestätigen', async () => {
  const doi = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  await db.exec(`update codes set status = 'widerrufen'`)
  assert.equal(await bestaetigen(doi), 'vergeben')
  assert.equal((await einreichen(code)).rows.length, 0)
})

test('Satz ohne gültige Sitzung oder über 280 Zeichen wird nicht gespeichert', async () => {
  assert.equal((await db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(neuesToken()), 'weil.', tokenHash(neuesToken())])).rows.length, 0)
  const doi = neuesToken()
  const sitzung = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  await bestaetigen(doi, sitzung)
  await assert.rejects(db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(sitzung), 'a'.repeat(281), tokenHash(neuesToken())]))
})

test('Zurückziehen löscht den Satz', async () => {
  const doi = neuesToken()
  const sitzung = neuesToken()
  const rueckzug = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  await bestaetigen(doi, sitzung)
  await db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(sitzung), 'weil.', tokenHash(rueckzug)])
  await db.exec(`update teilnahmen set status = 'freigegeben', entschieden_am = now()`)
  assert.equal(await wert('select count(*)::int from oeffentliche_stimmen()'), 1)
  assert.equal(await wert('select zurueckziehen($1)', [tokenHash(rueckzug)]), 'ok')
  assert.equal(await wert('select satz from teilnahmen'), null)
  assert.equal(await wert('select count(*)::int from oeffentliche_stimmen()'), 0)
  assert.equal(await wert('select zurueckziehen($1)', [tokenHash(rueckzug)]), 'schon')
})

test('Rate-Limit: 5 Versuche erlaubt, der 6. gesperrt, andere Besucher unberührt', async () => {
  for (let i = 1; i <= 5; i++) assert.equal(await wert('select rate_limit($1, 5, 900)', ['code:a']), true, `Versuch ${i}`)
  assert.equal(await wert('select rate_limit($1, 5, 900)', ['code:a']), false)
  assert.equal(await wert('select rate_limit($1, 5, 900)', ['code:b']), true)
  await db.exec(`update rate_limits set fenster_start = now() - interval '16 minutes' where schluessel = 'code:a'`)
  assert.equal(await wert('select rate_limit($1, 5, 900)', ['code:a']), true, 'nach Ablauf des Zeitfensters wieder frei')
})

test('Browser-Rollen kommen an keine Tabelle und keine Funktion', async () => {
  for (const rolle of ['anon', 'authenticated']) {
    await db.exec(`set role ${rolle}`)
    try {
      await assert.rejects(db.query('select * from codes'), `${rolle} darf codes nicht lesen`)
      await assert.rejects(db.query('select * from teilnahmen'))
      await assert.rejects(db.query(`select * from code_einreichen('a', 'b', 'c')`))
    } finally {
      await db.exec('reset role')
    }
  }
})

test('Admin: neuer Code sperrt den alten, alter Code ist danach wertlos', async () => {
  const neu = neuerCode()
  assert.equal(await wert('select code_neu($1, $2, $3)', [personId, codeHash(neu, GEHEIM), neu.slice(0, 2)]), 'ok')
  assert.equal((await einreichen(code)).rows.length, 0, 'alter Code gesperrt')
  assert.equal((await einreichen(neu)).rows.length, 1, 'neuer Code funktioniert')
  assert.equal(await wert(`select count(*)::int from codes where status <> 'widerrufen'`), 1)
})

test('Admin: neuer Code macht offene Bestätigungs-Links ungültig', async () => {
  const doi = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  const neu = neuerCode()
  await db.query('select code_neu($1, $2, $3)', [personId, codeHash(neu, GEHEIM), neu.slice(0, 2)])
  assert.equal(await bestaetigen(doi), 'ungueltig')
})

test('Admin: wer schon teilgenommen hat, bekommt keinen neuen Code', async () => {
  const doi = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  await bestaetigen(doi)
  const neu = neuerCode()
  assert.equal(await wert('select code_neu($1, $2, $3)', [personId, codeHash(neu, GEHEIM), neu.slice(0, 2)]), 'hat_teilgenommen')
  assert.equal(await wert(`select status from codes where abgeordnete_id = $1 and status <> 'widerrufen'`, [personId]), 'eingeloest')
})

test('Admin: Code sperren und nachschlagen', async () => {
  assert.equal(await wert('select name from code_nachschlagen($1)', [codeHash(code, GEHEIM)]), 'Erika Musterfrau')
  assert.equal(await wert('select code_sperren($1)', [personId]), 1)
  assert.equal(await wert('select status from code_nachschlagen($1)', [codeHash(code, GEHEIM)]), 'widerrufen')
  assert.equal((await einreichen(code)).rows.length, 0)
})

test('Admin: Übersicht zählt richtig', async () => {
  const doi = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  await bestaetigen(doi)
  const { rows } = await db.query<Record<string, number>>('select * from admin_uebersicht()')
  assert.equal(rows[0].eingeladen, 1)
  assert.equal(rows[0].eingeloest, 1)
  assert.equal(rows[0].freigegeben, 0)
})

test('Rate-Limit nur für Fehlversuche: Prüfen allein zählt nicht', async () => {
  for (let i = 0; i < 20; i++) assert.equal(await wert('select rate_limit_gesperrt($1, 10, 900)', ['code:x']), false)
  for (let i = 0; i < 10; i++) await db.query('select rate_limit($1, 10, 900)', ['code:x'])
  assert.equal(await wert('select rate_limit_gesperrt($1, 10, 900)', ['code:x']), true, 'nach 10 Fehlversuchen gesperrt')
  assert.equal(await wert('select rate_limit_gesperrt($1, 10, 900)', ['code:y']), false)
})

test('Datensparsamkeit: Zurückziehen löscht auch die E-Mail; Aufräumen löscht alte Reste', async () => {
  const doi = neuesToken()
  const sitzung = neuesToken()
  const rueckzug = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  await bestaetigen(doi, sitzung)
  await db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(sitzung), 'weil.', tokenHash(rueckzug)])
  await db.query('select zurueckziehen($1)', [tokenHash(rueckzug)])
  assert.equal(await wert('select email from teilnahmen'), null)

  // nie bestätigte Anmeldung von vor 3 Tagen + alte erledigte Anfrage
  const zweite = await wert<string>(`insert into abgeordnete (name, partei) values ('B', 'X') returning id`)
  const c2 = neuerCode()
  await db.query('insert into codes (abgeordnete_id, code_hash) values ($1, $2)', [zweite, codeHash(c2, GEHEIM)])
  await einreichen(c2, 'alt@example.com')
  await db.exec(`update teilnahmen set doi_ablauf = now() - interval '3 days' where status = 'unbestaetigt'`)
  await db.exec(`insert into code_anfragen (name, partei, email, status, erstellt_am) values ('A', 'B', 'a@example.com', 'erledigt', now() - interval '40 days'),
                                                                                        ('C', 'D', 'c@example.com', 'offen', now() - interval '40 days')`)
  await db.exec('select aufraeumen()')
  assert.equal(await wert(`select count(*)::int from teilnahmen where status = 'unbestaetigt'`), 0)
  assert.equal(await wert('select count(*)::int from code_anfragen'), 1, 'offene Anfragen bleiben')
})

test('Review: Original-Satz bleibt bei Korrektur erhalten; Versand-Reservierung nur einmal', async () => {
  const doi = neuesToken()
  const sitzung = neuesToken()
  await einreichen(code, 'erika@example.com', doi)
  await bestaetigen(doi, sitzung)
  await db.query('select * from satz_einreichen($1, $2, $3)', [tokenHash(sitzung), 'Orginal mit Tipfehler.', tokenHash(neuesToken())])
  await db.exec(`update teilnahmen set satz = 'Original ohne Tippfehler.'`)
  assert.equal(await wert('select satz_original from teilnahmen'), 'Orginal mit Tipfehler.')
  assert.equal(await wert('select versand_reservieren($1)', [personId]), true)
  assert.equal(await wert('select versand_reservieren($1)', [personId]), null, 'zweiter Klick: schon reserviert')
})
