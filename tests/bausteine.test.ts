import { test } from 'node:test'
import assert from 'node:assert/strict'
import { email, text } from '../src/lib/eingaben.ts'
import { eingangsMail } from '../src/lib/mailtexte.ts'
import { istToken, neuesToken } from '../src/lib/tokens.ts'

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
