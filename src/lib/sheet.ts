import 'server-only'
import { db, rpc } from './db'

/**
 * Verbindung zum Google Sheet über den „Briefkasten“ (Apps Script, betrieb/google-apps-script.js).
 * Der Server hat keinen Zugang zum Google-Konto — er kann nur Einträge einwerfen, Rückzüge melden
 * und die Spalte „Freigeben“ abholen, und das nur mit dem gemeinsamen Geheimnis.
 */
type Antwort = { ok: boolean; fehler?: string; freigaben?: { id: string; freigeben: boolean }[] }

export function sheetVerbunden(): boolean {
  return Boolean(process.env.SHEET_WEBHOOK_URL && process.env.SHEET_GEHEIMNIS)
}

async function aufruf(daten: Record<string, unknown>): Promise<Antwort> {
  const url = process.env.SHEET_WEBHOOK_URL
  const geheimnis = process.env.SHEET_GEHEIMNIS
  if (!url || !geheimnis) throw new Error('Google Sheet noch nicht verbunden')
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) throw new Error('SHEET_WEBHOOK_URL sieht nicht nach Apps Script aus')
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...daten, geheimnis }),
    redirect: 'follow', // Google antwortet über eine Weiterleitung
    signal: AbortSignal.timeout(25_000),
    cache: 'no-store',
  })
  const text = await r.text()
  let antwort: Antwort
  try {
    antwort = JSON.parse(text)
  } catch {
    throw new Error(`Google antwortete ${r.status} ohne JSON — ist die Web-App für „Jeder“ freigegeben?`)
  }
  if (!antwort.ok) throw new Error(antwort.fehler ?? 'Google Sheet meldet einen Fehler')
  return antwort
}

export type SheetEintrag = { id: string; name: string; partei: string; email: string; satz: string; eingereicht_am: string }

const berlin = (iso: string) =>
  new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Berlin' }).format(new Date(iso))

/** Einen bestätigten Eintrag ins Sheet schreiben. Klappt das nicht, holt der Timer es nach. */
export async function eintragInsSheet(e: SheetEintrag): Promise<boolean> {
  try {
    await aufruf({ aktion: 'eintragen', eintrag: { id: e.id, eingang: berlin(e.eingereicht_am), name: e.name, partei: e.partei, email: e.email, satz: e.satz } })
    await db().from('teilnahmen').update({ im_sheet: true }).eq('id', e.id)
    return true
  } catch (f) {
    console.error('[sheet] Eintrag nicht übertragen:', (f as Error).message)
    return false
  }
}

export async function rueckzugInsSheet(id: string): Promise<boolean> {
  try {
    await aufruf({ aktion: 'zurueckziehen', id })
    await db().from('teilnahmen').update({ sheet_rueckzug_offen: false }).eq('id', id)
    return true
  } catch (f) {
    console.error('[sheet] Rückzug nicht übertragen:', (f as Error).message)
    return false
  }
}

/** Alles nachtragen, was noch nicht im Sheet ist (Timer alle 15 Minuten und Admin-Knopf) */
export async function sheetNachziehen(): Promise<{ eingetragen: number; zurueckgezogen: number; offen: number }> {
  if (!sheetVerbunden()) return { eingetragen: 0, zurueckgezogen: 0, offen: 0 }
  const { data: neu } = await db()
    .from('teilnahmen')
    .select('id, name, partei, email, satz, eingereicht_am')
    .in('status', ['eingereicht', 'freigegeben', 'abgelehnt'])
    .eq('im_sheet', false)
    .order('eingereicht_am')
    .limit(100)
  let eingetragen = 0
  for (const e of (neu ?? []) as SheetEintrag[]) if (await eintragInsSheet(e)) eingetragen++
  const { data: weg } = await db().from('teilnahmen').select('id').eq('sheet_rueckzug_offen', true).limit(100)
  let zurueckgezogen = 0
  for (const w of weg ?? []) if (await rueckzugInsSheet(w.id)) zurueckgezogen++
  const offen = (neu?.length ?? 0) - eingetragen + (weg?.length ?? 0) - zurueckgezogen
  return { eingetragen, zurueckgezogen, offen }
}

/** Spalte „Freigeben“ aus dem Sheet übernehmen */
export async function freigabenAusSheet(): Promise<{ freigegeben: number; abgelehnt: number; gelesen: number }> {
  const { freigaben = [] } = await aufruf({ aktion: 'freigaben' })
  const gueltig = freigaben.filter((f) => /^[0-9a-f-]{36}$/.test(f.id) && typeof f.freigeben === 'boolean')
  const [r] = await rpc<{ freigegeben: number; abgelehnt: number }[]>('freigaben_uebernehmen', { p_daten: gueltig })
  return { ...r, gelesen: gueltig.length }
}

export async function sheetTesten(): Promise<string> {
  await aufruf({ aktion: 'test' })
  return 'Verbindung zum Google Sheet steht.'
}
