import 'server-only'
import { db, rpc } from './db'

/**
 * Verbindung zum Google Sheet über den „Briefkasten“ (Apps Script, betrieb/google-apps-script.js).
 * Der Server hat keinen Zugang zum Google-Konto — er kann nur Registrierungen einwerfen, Zitate
 * nachtragen, Löschungen melden und die Spalte „Freigeben“ abholen, nur mit dem gemeinsamen Geheimnis.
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

export type SheetEintrag = { id: string; name: string; partei: string; email: string; satz: string | null; eingereicht_am: string }

const berlin = (iso: string) =>
  new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Berlin' }).format(new Date(iso))

/** Registrierung ins Sheet schreiben (samt Zitat, falls schon da). Klappt das nicht, holt der Timer es nach. */
export async function eintragInsSheet(e: SheetEintrag): Promise<boolean> {
  try {
    await aufruf({
      aktion: 'eintragen',
      eintrag: { id: e.id, eingang: berlin(e.eingereicht_am), name: e.name, partei: e.partei, email: e.email, zitat: e.satz ?? '' },
    })
    await db().from('teilnahmen').update({ im_sheet: true, sheet_zitat_offen: false }).eq('id', e.id)
    return true
  } catch (f) {
    console.error('[sheet] Eintrag nicht übertragen:', (f as Error).message)
    return false
  }
}

export async function zitatInsSheet(id: string, zitat: string): Promise<boolean> {
  try {
    await aufruf({ aktion: 'zitat', id, zitat })
    await db().from('teilnahmen').update({ sheet_zitat_offen: false }).eq('id', id)
    return true
  } catch (f) {
    console.error('[sheet] Zitat nicht übertragen:', (f as Error).message)
    return false
  }
}

export async function loeschenImSheet(id: string): Promise<boolean> {
  try {
    await aufruf({ aktion: 'loeschen', id })
    await db().from('teilnahmen').update({ sheet_loeschen_offen: false }).eq('id', id)
    return true
  } catch (f) {
    console.error('[sheet] Löschung nicht übertragen:', (f as Error).message)
    return false
  }
}

/** Alles nachtragen, was noch nicht im Sheet ist (Timer alle 15 Minuten und Admin-Knopf) */
export async function sheetNachziehen(): Promise<{ eingetragen: number; zitate: number; geloescht: number; offen: number }> {
  if (!sheetVerbunden()) return { eingetragen: 0, zitate: 0, geloescht: 0, offen: 0 }
  const felder = 'id, name, partei, email, satz, eingereicht_am'
  const { data: neu } = await db().from('teilnahmen').select(felder).neq('status', 'geloescht').eq('im_sheet', false).order('eingereicht_am').limit(100)
  let eingetragen = 0
  for (const e of (neu ?? []) as SheetEintrag[]) if (await eintragInsSheet(e)) eingetragen++
  const { data: mitZitat } = await db().from('teilnahmen').select('id, satz').neq('status', 'geloescht').eq('im_sheet', true).eq('sheet_zitat_offen', true).limit(100)
  let zitate = 0
  for (const z of mitZitat ?? []) if (z.satz && (await zitatInsSheet(z.id, z.satz))) zitate++
  const { data: weg } = await db().from('teilnahmen').select('id').eq('sheet_loeschen_offen', true).limit(100)
  let geloescht = 0
  for (const w of weg ?? []) if (await loeschenImSheet(w.id)) geloescht++
  const offen = (neu?.length ?? 0) - eingetragen + (mitZitat?.length ?? 0) - zitate + (weg?.length ?? 0) - geloescht
  return { eingetragen, zitate, geloescht, offen }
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
