import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { abgeordneteAusCsv, domainsAusCsv } from './csv'
import { db, rpc } from './db'

/**
 * Die beiden Listen aus dem Google Sheet:
 *  - DOMAIN_LISTE_URL: Tab „Zugelassene Domains“ (als CSV im Web veröffentlicht)
 *  - ABGEORDNETE_LISTE_URL: Tab „Abgeordnete“ (als CSV im Web veröffentlicht)
 * Gelesen wird beim Abgleich (Admin-Knopf und alle 15 Minuten per Timer). Die Seite arbeitet
 * immer mit dem zuletzt erfolgreich gelesenen Stand aus der Datenbank — fällt Google aus, läuft sie weiter.
 */

async function csvHolen(url: string): Promise<string> {
  const r = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: 'follow', cache: 'no-store' })
  if (!r.ok) throw new Error(`Google antwortete ${r.status}`)
  const typ = r.headers.get('content-type') ?? ''
  const text = await r.text()
  // Ohne Veröffentlichung liefert Google eine Anmeldeseite statt CSV
  if (typ.includes('html') || text.trimStart().startsWith('<')) throw new Error('Keine CSV — ist der Tab im Web veröffentlicht?')
  if (text.length > 1_000_000) throw new Error('Liste zu groß')
  return text
}

export type Abgleich = { ok: boolean; meldung: string }

export async function domainsAbgleichen(): Promise<Abgleich> {
  const url = process.env.DOMAIN_LISTE_URL
  if (!url) return { ok: false, meldung: 'Domain-Liste noch nicht verbunden (DOMAIN_LISTE_URL fehlt).' }
  try {
    const domains = domainsAusCsv(await csvHolen(url))
    // Leere Liste nie übernehmen: Ein versehentlich geleerter Tab soll nicht alle aussperren
    if (domains.length === 0) return { ok: false, meldung: 'Im Tab steht keine gültige Domain — alte Liste bleibt.' }
    await db().from('einstellungen').update({ zugelassene_domains: domains, domains_stand: new Date().toISOString() }).eq('id', 1)
    return { ok: true, meldung: `Domains: ${domains.join(', ')}` }
  } catch (e) {
    console.error('[liste] Domains nicht gelesen:', (e as Error).message)
    return { ok: false, meldung: `Domains nicht gelesen: ${(e as Error).message}` }
  }
}

export async function abgeordneteAbgleichen(): Promise<Abgleich> {
  const url = process.env.ABGEORDNETE_LISTE_URL
  if (!url) return { ok: false, meldung: 'Abgeordneten-Liste noch nicht verbunden (ABGEORDNETE_LISTE_URL fehlt).' }
  try {
    const { zeilen, fehler } = abgeordneteAusCsv(await csvHolen(url))
    const { count } = await db().from('abgeordnete').select('id', { count: 'exact', head: true }).eq('aktiv', true)
    // Schutz gegen einen versehentlich gekürzten Tab: nicht mehr als die Hälfte auf einmal ausblenden
    if (zeilen.length === 0 || (count ?? 0) > 50 && zeilen.length < (count ?? 0) / 2) {
      return { ok: false, meldung: `Nur ${zeilen.length} Zeilen gelesen (bisher ${count}) — sieht nach einem Versehen aus, alte Liste bleibt.` }
    }
    const [r] = await rpc<{ neu: number; aktualisiert: number; ausgeblendet: number }[]>('abgeordnete_abgleichen', { p_daten: zeilen })
    return {
      ok: true,
      meldung: `Abgeordnete: ${r.neu} neu, ${r.aktualisiert} aktualisiert, ${r.ausgeblendet} ausgeblendet${fehler.length ? `, ${fehler.length} Zeilen mit Fehlern` : ''}.`,
    }
  } catch (e) {
    console.error('[liste] Abgeordnete nicht gelesen:', (e as Error).message)
    return { ok: false, meldung: `Abgeordnete nicht gelesen: ${(e as Error).message}` }
  }
}

/** Zugelassene Domains (Stand aus der Datenbank, kurz zwischengespeichert) */
export async function zugelasseneDomains(): Promise<string[]> {
  'use cache'
  cacheTag('listen')
  cacheLife('minutes')
  const { data, error } = await db().from('einstellungen').select('zugelassene_domains').eq('id', 1).single()
  if (error) throw new Error('Domains nicht lesbar')
  return (data.zugelassene_domains as string[]) ?? []
}

export type Auswahl = { id: string; name: string; partei: string }

/** Alle aktiven Abgeordneten für die Namenssuche beim Mitmachen */
export async function abgeordneteAuswahl(): Promise<Auswahl[]> {
  'use cache'
  cacheTag('listen')
  cacheLife('minutes')
  const { data, error } = await db().from('abgeordnete').select('id, name, partei').eq('aktiv', true).order('nachname').order('vorname')
  if (error) throw new Error('Abgeordnete nicht lesbar')
  return data as Auswahl[]
}
