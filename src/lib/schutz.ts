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
  code: { max: 5, sekunden: 15 * 60 },
  bestaetigen: { max: 20, sekunden: 15 * 60 },
  satz: { max: 10, sekunden: 15 * 60 },
  zurueckziehen: { max: 10, sekunden: 15 * 60 },
  codeVerloren: { max: 3, sekunden: 60 * 60 },
} as const

export type Aktion = keyof typeof GRENZEN

async function besucher(): Promise<string> {
  const kopf = await headers()
  // Nur die Kopfzeile, die nginx/Cloudflare selbst setzt — andere könnte jeder fälschen
  const ip = kopf.get(process.env.IP_HEADER || 'x-real-ip')?.trim() || 'unbekannt'
  return createHmac('sha256', process.env.IP_GEHEIMNIS ?? '').update(ip).digest('hex').slice(0, 32)
}

export async function erlaubt(aktion: Aktion): Promise<boolean> {
  const { max, sekunden } = GRENZEN[aktion]
  return rpc<boolean>('rate_limit', { p_schluessel: `${aktion}:${await besucher()}`, p_max: max, p_sekunden: sekunden })
}
