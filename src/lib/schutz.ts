import 'server-only'
import { createHmac } from 'node:crypto'
import { headers } from 'next/headers'
import { rpc } from './db'

/**
 * Bremse gegen zu viele Versuche (Brute-Force, Spam).
 * Gezählt wird pro Aktion und Besucher. Die IP-Adresse wird nie gespeichert,
 * nur ihr Fingerabdruck mit einem Geheimnis vom Server.
 */
export const GRENZEN = {
  // code, bestaetigen, zurueckziehen, anmelden: zählen nur Fehlversuche (siehe fehlversuch)
  code: { max: 10, sekunden: 15 * 60 },
  bestaetigen: { max: 10, sekunden: 15 * 60 },
  satz: { max: 10, sekunden: 15 * 60 },
  zurueckziehen: { max: 10, sekunden: 15 * 60 },
  codeVerloren: { max: 3, sekunden: 60 * 60 },
  anmelden: { max: 5, sekunden: 15 * 60 },
  zweiFaktor: { max: 5, sekunden: 15 * 60 },
  zugangAnfordern: { max: 3, sekunden: 60 * 60 },
} as const

export type Aktion = keyof typeof GRENZEN

async function besucher(): Promise<string> {
  const kopf = await headers()
  // Nur die Kopfzeile, die nginx/Cloudflare selbst setzt — andere könnte jeder fälschen
  const ip = kopf.get(process.env.IP_HEADER || 'x-real-ip')?.trim()
  if (!ip && process.env.NODE_ENV === 'production') console.warn('[schutz] IP-Kopfzeile fehlt — nginx-Einstellung prüfen')
  return createHmac('sha256', process.env.IP_GEHEIMNIS ?? '').update(ip || 'unbekannt').digest('hex').slice(0, 32)
}

/** Zählt jeden Aufruf (für Formulare, die man nicht oft absenden muss) */
export async function erlaubt(aktion: Aktion): Promise<boolean> {
  const { max, sekunden } = GRENZEN[aktion]
  return rpc<boolean>('rate_limit', { p_schluessel: `${aktion}:${await besucher()}`, p_max: max, p_sekunden: sekunden })
}

/** Nur nachsehen, ob gesperrt — zählt nichts */
export async function gesperrt(aktion: Aktion): Promise<boolean> {
  const { max, sekunden } = GRENZEN[aktion]
  return rpc<boolean>('rate_limit_gesperrt', { p_schluessel: `${aktion}:${await besucher()}`, p_max: max, p_sekunden: sekunden })
}

/** Einen Fehlversuch zählen */
export async function fehlversuch(aktion: Aktion): Promise<void> {
  await erlaubt(aktion)
}
