import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALPHABET, codeAnzeigen, codeHash, codeNormalisieren, neuerCode } from '../src/lib/codes.ts'
import { email, text } from '../src/lib/eingaben.ts'
import { eingangsMail } from '../src/lib/mailtexte.ts'

test('Codes: 8 Zeichen, ohne 0 O 1 I, keine Dopplungen in 10.000 Stück', () => {
  for (const z of '0O1I') assert.ok(!ALPHABET.includes(z))
  const alle = new Set(Array.from({ length: 10_000 }, neuerCode))
  assert.equal(alle.size, 10_000)
  for (const c of alle) assert.match(c, /^[23456789A-HJ-NP-Z]{8}$/)
})

test('Eingabe wird großzügig angenommen, Unsinn abgelehnt', () => {
  assert.equal(codeNormalisieren(' k7mx-4prh '), 'K7MX4PRH')
  assert.equal(codeNormalisieren('K7MX 4PRH'), 'K7MX4PRH')
  assert.equal(codeNormalisieren('K7MX4PR'), null)
  assert.equal(codeNormalisieren('K7MX4PR0'), null, '0 gibt es nicht')
  assert.equal(codeNormalisieren("' or 1=1 --"), null)
  assert.equal(codeAnzeigen('K7MX4PRH'), 'K7MX-4PRH')
})

test('Fingerabdruck hängt vom Geheimnis ab und verrät den Code nicht', () => {
  const a = codeHash('K7MX4PRH', 'a'.repeat(64))
  assert.equal(a, codeHash('K7MX4PRH', 'a'.repeat(64)))
  assert.notEqual(a, codeHash('K7MX4PRH', 'b'.repeat(64)))
  assert.ok(!a.includes('K7MX'))
  assert.throws(() => codeHash('K7MX4PRH', ''))
})

test('Eingaben werden gesäubert', () => {
  assert.equal(text('  weil\n\njedes   Kind\u0000 zählt ', 280), 'weil jedes Kind zählt')
  assert.equal(text('a'.repeat(281), 280), null)
  assert.equal(text('   ', 280), null)
  assert.equal(email(' Erika@Example.com '), 'erika@example.com')
  assert.equal(email('keine-mail'), null)
  assert.equal(email('a@b.c<script>'), null)
})

test('Mails maskieren eingegebenen Text (kein HTML aus Sätzen)', () => {
  const mail = eingangsMail('Erika', '<img src=x onerror=alert(1)>', 'https://example.com/zurueckziehen/abc')
  assert.ok(!mail.html.includes('<img'))
  assert.ok(mail.html.includes('&lt;img'))
})
