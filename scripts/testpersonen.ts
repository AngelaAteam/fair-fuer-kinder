/**
 * Nur für den Testbetrieb: legt drei Test-Abgeordnete an, bis die echte Liste aus dem
 * Google Sheet verbunden ist. Der erste echte Abgleich blendet sie automatisch aus.
 *
 *   npm run personen:test
 */
import { createClient } from '@supabase/supabase-js'

if (process.env.APP_UMGEBUNG === 'live') {
  console.log('Im Live-Betrieb gesperrt.')
  process.exit(1)
}
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
const test = [
  { vorname: 'Erika', nachname: 'Test-Musterfrau', partei: 'Testpartei Grün', fraktion: 'Testfraktion', titel: 'Dr.' },
  { vorname: 'Max', nachname: 'Test-Mustermann', partei: 'Testpartei Rot', fraktion: 'Testfraktion', titel: null },
  { vorname: 'Anna', nachname: 'Test-Beispiel', partei: 'Testpartei Gelb', fraktion: 'Testfraktion', titel: null },
]
for (const p of test) {
  const name = [p.titel, p.vorname, p.nachname].filter(Boolean).join(' ')
  const { data } = await db.from('abgeordnete').select('id').eq('vorname', p.vorname).eq('nachname', p.nachname).maybeSingle()
  const { error } = data
    ? await db.from('abgeordnete').update({ aktiv: true }).eq('id', data.id)
    : await db.from('abgeordnete').insert({ ...p, name, aktiv: true })
  console.log(error ? `  Fehler bei ${name}: ${error.message}` : `  ${name} (${p.partei})`)
}
