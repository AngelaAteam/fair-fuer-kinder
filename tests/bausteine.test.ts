import { test } from 'node:test'
import assert from 'node:assert/strict'
import { adresseZuName, domainNormalisieren, domainZugelassen } from '../src/lib/adresse.ts'
import { abgeordneteAusCsv, domainsAusCsv } from '../src/lib/csv.ts'
import { email, text } from '../src/lib/eingaben.ts'
import { eingangsMail } from '../src/lib/mailtexte.ts'
import { istToken, neuesToken } from '../src/lib/tokens.ts'

test('Domains: „@bundestag.de“ aus dem Sheet wird zu bundestag.de; Unsinn fliegt raus', () => {
  assert.equal(domainNormalisieren(' @Bundestag.de '), 'bundestag.de')
  assert.equal(domainNormalisieren('Domain'), null)
  assert.equal(domainNormalisieren('gmail'), null)
  assert.deepEqual(domainsAusCsv('Zugelassene Domains\n@bundestag.de\n@BUNDESTAG.de\nquatsch\n@stk.bayern.de\n'), ['bundestag.de', 'stk.bayern.de'])
})

test('Domain-Prüfung: nur exakt zugelassene Domains, keine Tricks', () => {
  const d = ['bundestag.de']
  assert.equal(domainZugelassen('erika.musterfrau@bundestag.de', d), true)
  assert.equal(domainZugelassen('Erika@BUNDESTAG.DE', d), true)
  assert.equal(domainZugelassen('x@fake-bundestag.de', d), false)
  assert.equal(domainZugelassen('x@bundestag.de.evil.com', d), false)
  assert.equal(domainZugelassen('x@sub.bundestag.de', d), false)
  assert.equal(domainZugelassen('x@bundestag.de@gmail.com', d), false)
  assert.equal(domainZugelassen('x@gmail.com', []), false, 'leere Liste: niemand')
})

test('Adress-Ampel für die Moderation', () => {
  assert.equal(adresseZuName('erika.musterfrau@bundestag.de', 'Erika', 'Musterfrau'), 'passt')
  assert.equal(adresseZuName('reem.alabali-radovan@bundestag.de', 'Reem', 'Alabali Radovan'), 'passt')
  assert.equal(adresseZuName('adis.ahmetovic@bundestag.de', 'Adis', 'Ahmetović'), 'passt')
  assert.equal(adresseZuName('doerte.baer@bundestag.de', 'Dörte', 'Bär'), 'passt')
  assert.equal(adresseZuName('norbert.altenkamp@bundestag.de', 'Norbert Maria', 'Altenkamp'), 'passt')
  assert.equal(adresseZuName('michael.arndt@bundestag.de', 'Michael „Moses“', 'Arndt'), 'passt')
  assert.equal(adresseZuName('anna.schmidt.ma01@bundestag.de', 'Erika', 'Musterfrau'), 'buero')
  assert.equal(adresseZuName('max.mustermann@bundestag.de', 'Erika', 'Musterfrau'), 'anders')
  assert.equal(adresseZuName('poststelle@bundestag.de', 'Erika', 'Musterfrau'), 'anders')
})

test('Abgeordneten-Liste aus dem Sheet (Komma, Anführungszeichen, Titel, Umlaute)', () => {
  const r = abgeordneteAusCsv('Vorname,Nachname,Partei,Fraktion,Titel\nSanae,Abdi,SPD,SPD,\n"Michael „Moses“",Arndt,Die Linke,Die Linke,Dr.\nKnut,,CDU,CDU/CSU,\n')
  assert.equal(r.zeilen.length, 2)
  assert.deepEqual(r.zeilen[1], { vorname: 'Michael „Moses“', nachname: 'Arndt', partei: 'Die Linke', fraktion: 'Die Linke', titel: 'Dr.', email: '' })
  assert.deepEqual(r.fehler.map((f) => f.zeile), [4])
  assert.match(abgeordneteAusCsv('Name;Partei\nA;B\n').fehler[0].grund, /Vorname/)
})

test('Tokens: 256 Bit, Format geprüft', () => {
  assert.ok(istToken(neuesToken()))
  assert.equal(istToken('kurz'), false)
})

test('Eingaben werden gesäubert', () => {
  assert.equal(text('  weil\n\njedes   Kind\u0000 zählt ', 280), 'weil jedes Kind zählt')
  assert.equal(text('a'.repeat(281), 280), null)
  assert.equal(email(' Erika@Bundestag.de '), 'erika@bundestag.de')
  assert.equal(email('a@b.c<script>'), null)
})

test('Mails maskieren eingegebenen Text (kein HTML aus Sätzen)', () => {
  const mail = eingangsMail('Erika', '<img src=x onerror=alert(1)>', 'https://example.com/zurueckziehen/abc')
  assert.ok(!mail.html.includes('<img'))
})
