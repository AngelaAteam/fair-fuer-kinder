/**
 * Nur für den Testbetrieb: legt Test-Abgeordnete an und zeigt ihre Codes EINMAL an.
 * (Danach sind sie nur noch als Fingerabdruck gespeichert.) Den richtigen Weg
 * — CSV hochladen, Codes erzeugen, versenden — gibt es ab Phase 3 im Admin.
 *
 *   npm run codes:test            3 Test-Codes
 *   npm run codes:test -- 5       5 Test-Codes
 */
import { createClient } from '@supabase/supabase-js'
import { codeAnzeigen, codeHash, neuerCode } from '../src/lib/codes.ts'

if (process.env.APP_UMGEBUNG === 'live') {
  console.log('Im Live-Betrieb gesperrt.')
  process.exit(1)
}
const anzahl = Math.min(Number(process.argv[2] ?? 3) || 3, 20)
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
const parteien = ['Testpartei Grün', 'Testpartei Rot', 'Testpartei Gelb']

console.log('\nTest-Codes (nur jetzt sichtbar):\n')
for (let i = 0; i < anzahl; i++) {
  const name = `Test-Abgeordnete ${Date.now().toString(36).slice(-4).toUpperCase()}-${i + 1}`
  const partei = parteien[i % parteien.length]
  const { data: person, error } = await db.from('abgeordnete').insert({ name, partei }).select('id').single()
  if (error) throw new Error(error.message)
  const code = neuerCode()
  const { error: f } = await db.from('codes').insert({ abgeordnete_id: person.id, code_hash: codeHash(code, process.env.CODE_GEHEIMNIS ?? '') })
  if (f) throw new Error(f.message)
  console.log(`  ${codeAnzeigen(code)}   ${name} (${partei})`)
}
console.log('')
