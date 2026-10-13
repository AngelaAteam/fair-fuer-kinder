// Täglicher Aufräum-Lauf (siehe betrieb/fair-fuer-kinder-aufraeumen.timer).
// Ruft die Datenbank-Funktion aufraeumen() auf. Ohne Abhängigkeiten, nur mit fetch.
const url = process.env.SUPABASE_URL
const schluessel = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !schluessel) {
  console.error('SUPABASE_URL oder SUPABASE_SERVICE_ROLE_KEY fehlt')
  process.exit(1)
}
const antwort = await fetch(`${url}/rest/v1/rpc/aufraeumen`, {
  method: 'POST',
  headers: { apikey: schluessel, Authorization: `Bearer ${schluessel}`, 'Content-Type': 'application/json' },
  body: '{}',
})
if (!antwort.ok) {
  console.error(`Aufräumen fehlgeschlagen: ${antwort.status}`)
  process.exit(1)
}
console.log('Aufräumen erledigt')
