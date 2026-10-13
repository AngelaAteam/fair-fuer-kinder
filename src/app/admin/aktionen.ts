'use server'

import { updateTag } from 'next/cache'
import { brauchtBrief, type Person } from '@/lib/admin/typen'
import { domain, protokolliere } from '@/lib/admin/protokoll'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { codeFuerBrief, codeSenden, pause, type Versandergebnis } from '@/lib/admin/versand'
import { codeHash, codeNormalisieren } from '@/lib/codes'
import { csvLesen, csvSchreiben, type Zeile } from '@/lib/csv'
import { db, rpc } from '@/lib/db'
import * as eingabe from '@/lib/eingaben'

/**
 * Alle Aktionen des Admin-Bereichs. Jede prüft zuerst selbst Login + 2FA (verlangeAdmin) —
 * auch wenn die Seite das schon getan hat, denn Aktionen lassen sich direkt aufrufen.
 * Protokolliert wird nur, WAS passiert ist, nie wer betroffen ist.
 */
export type Meldung = { ok?: string; fehler?: string; warnung?: boolean }

const MAX_CSV = 200_000 // Zeichen; 700 Abgeordnete brauchen etwa 70.000
const MAX_STAPEL = 50 // passt sicher in die Wartezeit von nginx
const MAILPAUSE_MS = 1500 // Abstand zwischen zwei Mails: wirkt weniger nach Massenversand

const MELDUNG: Record<Versandergebnis, string> = {
  ok: 'Verschickt.',
  hat_teilgenommen: 'Diese Person hat schon teilgenommen — kein neuer Code nötig.',
  keine_email: 'Für diese Person ist keine E-Mail-Adresse hinterlegt.',
  mailfehler: 'Die Mail konnte nicht verschickt werden. Der bisherige Code bleibt gültig.',
  laeuft: 'Diese Person wurde gerade eben schon angeschrieben. Bitte 10 Minuten warten.',
}

function idPruefen(id: unknown): string {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) throw new Error('Ungültige ID')
  return id
}

// ── Liste importieren ──

export async function csvPruefen(inhalt: string): Promise<{ zeilen: Zeile[]; fehler: { zeile: number; grund: string }[]; schonDa: string[] }> {
  await verlangeAdmin()
  if (typeof inhalt !== 'string' || inhalt.length > MAX_CSV) return { zeilen: [], fehler: [{ zeile: 0, grund: 'Datei zu groß (max. 200 KB).' }], schonDa: [] }
  const { zeilen, fehler } = csvLesen(inhalt)
  const { data } = await db().from('abgeordnete').select('email').not('email', 'is', null)
  const vorhanden = new Set((data ?? []).map((z) => String(z.email).toLowerCase()))
  const schonDa = zeilen.filter((z) => z.email && vorhanden.has(z.email)).map((z) => z.email!)
  return { zeilen, fehler, schonDa }
}

export async function csvImportieren(inhalt: string): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  // Datei wird auf dem Server noch einmal vollständig geprüft — nichts aus dem Browser wird blind übernommen
  const { zeilen, schonDa } = await csvPruefen(inhalt)
  const neu = zeilen.filter((z) => !z.email || !schonDa.includes(z.email))
  if (neu.length === 0) return { fehler: 'Keine neuen Personen in der Datei.' }
  const { error } = await db().from('abgeordnete').insert(neu)
  if (error) {
    console.error('[admin] Import fehlgeschlagen:', error.code)
    return { fehler: 'Import fehlgeschlagen. Bitte noch einmal versuchen.' }
  }
  console.info(`[admin] ${neu.length} Personen importiert`)
  await protokolliere(admin, 'import', null, { neu: neu.length, schonDa: schonDa.length })
  return { ok: `${neu.length} Personen importiert${schonDa.length ? `, ${schonDa.length} waren schon da` : ''}.` }
}

export async function personHinzufuegen(_: Meldung, form: FormData): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const name = eingabe.text(form.get('name'), 200)
  const partei = eingabe.text(form.get('partei'), 100)
  const rohEmail = String(form.get('email') ?? '').trim()
  const email = rohEmail ? eingabe.email(rohEmail) : null
  const wahlkreis = eingabe.text(form.get('wahlkreis'), 200)
  if (!name || !partei) return { fehler: 'Name und Partei sind Pflicht.' }
  if (rohEmail && !email) return { fehler: 'Die E-Mail-Adresse ist ungültig.' }
  const { error } = await db().from('abgeordnete').insert({ name, partei, email, wahlkreis })
  if (error) return { fehler: error.code === '23505' ? 'Diese E-Mail-Adresse gibt es schon.' : 'Speichern fehlgeschlagen.' }
  await protokolliere(admin, 'person_hinzugefuegt', null, { name, partei })
  return { ok: `${name} hinzugefügt. Den Code verschickst du unter „Personen“.` }
}

// ── Versand ──

async function personen(): Promise<Person[]> {
  return rpc<Person[]>('admin_personen', {})
}

async function stapelSenden(admin: string, auswahl: Person[], art: 'einladung' | 'erinnerung'): Promise<Meldung> {
  let ok = 0
  let uebersprungen = 0
  for (const p of auswahl) {
    const r = await codeSenden(p, art)
    if (r === 'mailfehler') {
      // Meist ist das Tageslimit des Mailkontos erreicht — dann sofort aufhören
      await protokolliere(admin, art, null, { verschickt: ok, abgebrochen: true })
      return { fehler: `${ok} verschickt, dann ist der Versand fehlgeschlagen. Bitte später erneut starten.` }
    }
    if (r === 'ok') ok++
    else uebersprungen++
    await pause(MAILPAUSE_MS)
  }
  console.info(`[admin] ${art}: ${ok} verschickt, ${uebersprungen} übersprungen`)
  await protokolliere(admin, art, null, { verschickt: ok, uebersprungen })
  return { ok: `${ok} ${art === 'einladung' ? 'Einladungen' : 'Erinnerungen'} verschickt${uebersprungen ? `, ${uebersprungen} übersprungen` : ''}.` }
}

export async function einladungenSenden(anzahl: number): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const n = Math.min(Math.max(Math.floor(Number(anzahl)) || 0, 1), MAX_STAPEL)
  const offen = (await personen()).filter(
    (p) => p.email && !p.unzustellbar && !p.einladung_versendet_am && !['bestaetigt', 'eingereicht', 'freigegeben'].includes(p.teilnahme_status ?? ''),
  )
  if (offen.length === 0) return { ok: 'Alle mit E-Mail-Adresse sind schon eingeladen.' }
  return stapelSenden(admin, offen.slice(0, n), 'einladung')
}

export async function erinnerungenSenden(tage: number, anzahl: number): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const t = Math.min(Math.max(Math.floor(Number(tage)) || 7, 1), 60)
  const n = Math.min(Math.max(Math.floor(Number(anzahl)) || 0, 1), MAX_STAPEL)
  const grenze = Date.now() - t * 24 * 60 * 60 * 1000
  const faellig = (await personen()).filter(
    (p) =>
      p.email && !p.unzustellbar && p.code_status === 'aktiv' && !p.erinnerung_versendet_am &&
      p.einladung_versendet_am && new Date(p.einladung_versendet_am).getTime() < grenze,
  )
  if (faellig.length === 0) return { ok: `Niemand ist fällig (eingeladen vor mehr als ${t} Tagen, noch nicht eingelöst, noch nicht erinnert).` }
  return stapelSenden(admin, faellig.slice(0, n), 'erinnerung')
}

export async function codeNeuSenden(id: string): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const { data: p } = await db().from('abgeordnete').select('id, name, email').eq('id', idPruefen(id)).single()
  if (!p) return { fehler: 'Person nicht gefunden.' }
  const r = await codeSenden(p, 'neu')
  if (r === 'ok') await protokolliere(admin, 'code_neu', p.id)
  return r === 'ok' ? { ok: `Neuer Code an ${p.name} verschickt. Der alte gilt nicht mehr.` } : { fehler: MELDUNG[r] }
}

export async function codeSperren(id: string): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const n = await rpc<number>('code_sperren', { p_abgeordnete_id: idPruefen(id) })
  if (n > 0) await protokolliere(admin, 'code_gesperrt', id)
  return n > 0 ? { ok: 'Code gesperrt.' } : { fehler: 'Kein aktiver Code vorhanden (vielleicht schon eingelöst).' }
}

export async function unzustellbarSetzen(id: string, wert: boolean): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  await db().from('abgeordnete').update({ unzustellbar: Boolean(wert) }).eq('id', idPruefen(id))
  await protokolliere(admin, 'unzustellbar', id, { wert: Boolean(wert) })
  return { ok: wert ? 'Als unzustellbar markiert — kommt in den Brief-Export.' : 'Markierung entfernt.' }
}

/**
 * Für alle ohne E-Mail oder mit unzustellbarer Mail, die noch KEINEN Brief bekommen haben:
 * neue Codes erzeugen und als Tabelle für Serienbriefe liefern. Wer schon einen Brief-Code hat,
 * wird übersprungen — sonst würden Briefe ungültig, die schon in der Post sind.
 */
export async function briefExport(): Promise<{ csv?: string; anzahl: number; fehler?: string }> {
  const { email: admin } = await verlangeAdmin()
  const zeilen: string[][] = []
  for (const p of await personen()) {
    if (!brauchtBrief(p)) continue
    const code = await codeFuerBrief(p.id)
    if (!code) continue
    zeilen.push([p.name, p.partei, p.wahlkreis ?? '', code])
    const jetzt = new Date().toISOString()
    await db().from('abgeordnete').update({ brief_versendet_am: jetzt }).eq('id', p.id)
    await db().from('abgeordnete').update({ einladung_versendet_am: jetzt }).eq('id', p.id).is('einladung_versendet_am', null)
  }
  console.info(`[admin] Brief-Export: ${zeilen.length} Codes erzeugt`)
  await protokolliere(admin, 'brief_export', null, { anzahl: zeilen.length })
  if (zeilen.length === 0) return { anzahl: 0, fehler: 'Niemand braucht einen Brief: Alle haben eine zustellbare Mail, schon einen Brief-Code oder schon teilgenommen.' }
  return { csv: csvSchreiben(['Name', 'Partei', 'Wahlkreis', 'Code'], zeilen), anzahl: zeilen.length }
}

export async function codeNachschlagen(_: Meldung, form: FormData): Promise<Meldung> {
  await verlangeAdmin()
  const code = codeNormalisieren(String(form.get('code') ?? ''))
  if (!code) return { fehler: 'Ein Code hat 8 Zeichen.' }
  const [t] = await rpc<{ name: string; partei: string; status: string }[]>('code_nachschlagen', {
    p_code_hash: codeHash(code, process.env.CODE_GEHEIMNIS ?? ''),
  })
  if (!t) return { fehler: 'Diesen Code gibt es nicht.' }
  const status = { aktiv: 'gültig, noch nicht eingelöst', eingeloest: 'eingelöst', widerrufen: 'gesperrt' }[t.status] ?? t.status
  return { ok: `Gehört zu ${t.name} (${t.partei}) — ${status}.` }
}

// ── Moderation ──

export async function eintragEntscheiden(id: string, entscheidung: 'freigegeben' | 'abgelehnt' | 'eingereicht'): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  if (!['freigegeben', 'abgelehnt', 'eingereicht'].includes(entscheidung)) return { fehler: 'Ungültig.' }
  const { data, error } = await db()
    .from('teilnahmen')
    .update({ status: entscheidung, entschieden_am: entscheidung === 'eingereicht' ? null : new Date().toISOString() })
    .eq('id', idPruefen(id))
    .in('status', ['eingereicht', 'freigegeben', 'abgelehnt'])
    .select('id')
  if (error || !data?.length) return { fehler: 'Eintrag nicht gefunden oder inzwischen zurückgezogen.' }
  updateTag('stimmen')
  await protokolliere(admin, `eintrag_${entscheidung}`, id)
  return { ok: { freigegeben: 'Freigegeben — jetzt öffentlich.', abgelehnt: 'Abgelehnt.', eingereicht: 'Zurück in die Warteschlange.' }[entscheidung] }
}

export async function eintragBearbeiten(id: string, satz: string): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const neu = eingabe.text(satz, eingabe.SATZ_MAX)
  if (!neu) return { fehler: `Der Satz braucht 1 bis ${eingabe.SATZ_MAX} Zeichen.` }
  const { data: vorher } = await db().from('teilnahmen').select('satz').eq('id', idPruefen(id)).single()
  const { data } = await db()
    .from('teilnahmen')
    .update({ satz: neu })
    .eq('id', idPruefen(id))
    .in('status', ['eingereicht', 'freigegeben', 'abgelehnt'])
    .select('id')
  if (!data?.length) return { fehler: 'Eintrag nicht gefunden oder inzwischen zurückgezogen.' }
  updateTag('stimmen')
  await protokolliere(admin, 'eintrag_korrigiert', id, { vorher: vorher?.satz ?? null, nachher: neu })
  return { ok: 'Gespeichert. Der Original-Satz bleibt im Hintergrund gespeichert.' }
}

// ── „Code verloren?“-Anfragen ──

/** Passt die Adresse aus der Anfrage plausibel zur Person? Sonst könnte jemand fremde Codes abgreifen. */
function adressePlausibel(anfrageEmail: string, personEmail: string | null): boolean {
  const a = anfrageEmail.toLowerCase()
  return a === (personEmail ?? '').toLowerCase() || a.endsWith('@bundestag.de')
}

export async function anfrageZuordnen(anfrageId: string, personId: string, trotzdem = false): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const { data: a } = await db().from('code_anfragen').select('id, email, status').eq('id', idPruefen(anfrageId)).single()
  const { data: p } = await db().from('abgeordnete').select('id, name, email').eq('id', idPruefen(personId)).single()
  if (!a || a.status !== 'offen' || !p) return { fehler: 'Anfrage oder Person nicht gefunden.' }
  const plausibel = adressePlausibel(a.email, p.email)
  if (!plausibel && trotzdem !== true) {
    return {
      warnung: true,
      fehler: `Achtung: ${a.email} ist weder die hinterlegte Adresse von ${p.name} noch eine @bundestag.de-Adresse. Bitte erst im Büro anrufen und nachfragen.`,
    }
  }
  const r = await codeSenden(p, 'neu', a.email)
  if (r !== 'ok') return { fehler: MELDUNG[r] }
  await db().from('code_anfragen').update({ status: 'erledigt' }).eq('id', a.id)
  await protokolliere(admin, 'anfrage_zugeordnet', p.id, { domain: domain(a.email), plausibel, trotzdem: !plausibel })
  return { ok: `Neuer Code für ${p.name} an die Adresse aus der Anfrage verschickt.` }
}

export async function anfrageAblehnen(anfrageId: string): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  await db().from('code_anfragen').update({ status: 'abgelehnt' }).eq('id', idPruefen(anfrageId)).eq('status', 'offen')
  await protokolliere(admin, 'anfrage_abgelehnt', anfrageId)
  return { ok: 'Anfrage abgelehnt.' }
}

// ── Inhalte ──

export async function einstellungenSpeichern(_: Meldung, form: FormData): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const roh = String(form.get('petitionstext') ?? '')
  if (roh.length > 5000) return { fehler: 'Der Petitionstext darf höchstens 5.000 Zeichen haben.' }
  // Absätze bleiben erhalten, nur Steuerzeichen fliegen raus
  const petitionstext = roh.normalize('NFC').replace(/\r\n/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim()
  const datum = String(form.get('ergebnis_datum') ?? '').trim()
  if (datum && !/^\d{4}-\d{2}-\d{2}$/.test(datum)) return { fehler: 'Bitte ein gültiges Datum wählen.' }
  const { error } = await db().from('einstellungen').update({ petitionstext, ergebnis_datum: datum || null }).eq('id', 1)
  if (error) return { fehler: 'Speichern fehlgeschlagen.' }
  updateTag('einstellungen')
  await protokolliere(admin, 'einstellungen', null, { ergebnis_datum: datum || null, petitionstext_zeichen: petitionstext.length })
  return { ok: 'Gespeichert. Die Seite zeigt die Änderung sofort.' }
}
