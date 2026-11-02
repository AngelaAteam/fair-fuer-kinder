'use server'

import { updateTag } from 'next/cache'
import { protokolliere } from '@/lib/admin/protokoll'
import type { Person } from '@/lib/admin/typen'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { einladungSenden, pause, type Versandergebnis } from '@/lib/admin/versand'
import { db, rpc } from '@/lib/db'
import * as eingabe from '@/lib/eingaben'
import { abgeordneteAbgleichen, domainsAbgleichen } from '@/lib/liste'

/**
 * Alle Aktionen des Admin-Bereichs. Jede prüft zuerst selbst Login + 2FA (verlangeAdmin) —
 * auch wenn die Seite das schon getan hat, denn Aktionen lassen sich direkt aufrufen.
 * Protokolliert wird nur, WAS passiert ist, nie wer betroffen ist.
 */
export type Meldung = { ok?: string; fehler?: string; warnung?: boolean }

const MAX_STAPEL = 50 // passt sicher in die Wartezeit von nginx
const MAILPAUSE_MS = 1500 // Abstand zwischen zwei Mails: wirkt weniger nach Massenversand

const MELDUNG: Record<Versandergebnis, string> = {
  ok: 'Verschickt.',
  hat_teilgenommen: 'Diese Person hat schon teilgenommen — keine Einladung nötig.',
  keine_email: 'Für diese Person ist keine E-Mail-Adresse hinterlegt.',
  mailfehler: 'Die Mail konnte nicht verschickt werden. Bitte später noch einmal versuchen.',
  laeuft: 'Diese Person wurde gerade eben schon angeschrieben. Bitte 10 Minuten warten.',
}

function idPruefen(id: unknown): string {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) throw new Error('Ungültige ID')
  return id
}

// ── Versand ──

async function personen(): Promise<Person[]> {
  return rpc<Person[]>('admin_personen', {})
}

async function stapelSenden(admin: string, auswahl: Person[], art: 'einladung' | 'erinnerung'): Promise<Meldung> {
  let ok = 0
  let uebersprungen = 0
  for (const p of auswahl) {
    const r = await einladungSenden(p, art)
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
      p.email && !p.unzustellbar && !p.teilnahme_status && !p.erinnerung_versendet_am &&
      p.einladung_versendet_am && new Date(p.einladung_versendet_am).getTime() < grenze,
  )
  if (faellig.length === 0) return { ok: `Niemand ist fällig (eingeladen vor mehr als ${t} Tagen, noch nicht mitgemacht, noch nicht erinnert).` }
  return stapelSenden(admin, faellig.slice(0, n), 'erinnerung')
}

export async function einladungErneutSenden(id: string): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const { data: p } = await db().from('abgeordnete').select('id, name, email').eq('id', idPruefen(id)).single()
  if (!p) return { fehler: 'Person nicht gefunden.' }
  const r = await einladungSenden(p, 'einladung')
  if (r === 'ok') await protokolliere(admin, 'einladung_einzeln', p.id)
  return r === 'ok' ? { ok: `Einladung an ${p.name} verschickt.` } : { fehler: MELDUNG[r] }
}

export async function unzustellbarSetzen(id: string, wert: boolean): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  await db().from('abgeordnete').update({ unzustellbar: Boolean(wert) }).eq('id', idPruefen(id))
  await protokolliere(admin, 'unzustellbar', id, { wert: Boolean(wert) })
  return { ok: wert ? 'Als unzustellbar markiert — bitte die Adresse im Google Sheet korrigieren.' : 'Markierung entfernt.' }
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

// ── Listen aus dem Google Sheet ──

export async function listenAbgleichen(): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const ergebnisse = [await domainsAbgleichen(), await abgeordneteAbgleichen()]
  updateTag('listen')
  await protokolliere(admin, 'listen_abgleich', null, { ok: ergebnisse.map((e) => e.ok) })
  const text = ergebnisse.map((e) => e.meldung).join(' ')
  return ergebnisse.every((e) => e.ok) ? { ok: text } : { fehler: text }
}
