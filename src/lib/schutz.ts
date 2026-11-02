import 'server-only'
import { createHmac } from 'node:crypto'
import { headers } from 'next/headers'
import { rpc } from './db'
import { schicke } from './mail'

/**
 * Bremse gegen zu viele Versuche (Brute-Force, Spam).
 * Gezählt wird pro Aktion und Besucher. Die IP-Adresse wird nie gespeichert,
 * nur ihr Fingerabdruck mit einem Geheimnis vom Server.
 */
export const GRENZEN = {
  // bestaetigen, zurueckziehen, anmelden, zweiFaktor: zählen nur Fehlversuche (siehe fehlversuch)
  eintragen: { max: 30, sekunden: 15 * 60 }, // zählt jeden Eintrag — großzügig, Bundestagsbüros teilen sich vermutlich eine Adresse
  bestaetigen: { max: 10, sekunden: 15 * 60 },
  zurueckziehen: { max: 10, sekunden: 15 * 60 },
  anmelden: { max: 5, sekunden: 15 * 60 },
  zweiFaktor: { max: 5, sekunden: 15 * 60 },
  zugangAnfordern: { max: 3, sekunden: 60 * 60 },
} as const

export type Aktion = keyof typeof GRENZEN

/** Nicht umkehrbarer Fingerabdruck (z. B. einer E-Mail-Adresse) für Zähler — nie der Klartext */
export function fingerabdruck(wert: string): string {
  return createHmac('sha256', process.env.IP_GEHEIMNIS ?? '').update(wert).digest('hex').slice(0, 32)
}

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

/**
 * Alarm, wenn über ALLE Besucher hinweg auffällig viele Fehlversuche kommen —
 * z. B. ein Angriff von vielen Adressen gleichzeitig. Höchstens eine Mail pro Stunde und Art.
 */
const ALARM: Partial<Record<Aktion, { max: number; sekunden: number; text: string }>> = {
  eintragen: { max: 60, sekunden: 10 * 60, text: 'neue Einträge (ungewöhnlich viele, vielleicht Spam)' },
  bestaetigen: { max: 30, sekunden: 10 * 60, text: 'ungültige Bestätigungslinks' },
  anmelden: { max: 10, sekunden: 10 * 60, text: 'fehlgeschlagene Admin-Anmeldungen' },
  zweiFaktor: { max: 10, sekunden: 10 * 60, text: 'falsche 2FA-Codes im Admin' },
}

/** Grenze für einen festen Schlüssel statt pro Besucher (z. B. pro Code) */
export async function schluesselGesperrt(schluessel: string, max: number, sekunden: number): Promise<boolean> {
  return rpc<boolean>('rate_limit_gesperrt', { p_schluessel: schluessel, p_max: max, p_sekunden: sekunden })
}
export async function schluesselZaehlen(schluessel: string, max: number, sekunden: number): Promise<void> {
  await rpc<boolean>('rate_limit', { p_schluessel: schluessel, p_max: max, p_sekunden: sekunden })
}

/** Einen Fehlversuch zählen (pro Besucher und insgesamt) */
export async function fehlversuch(aktion: Aktion): Promise<void> {
  await erlaubt(aktion)
  await auffaellig(aktion)
}

/** Über alle Besucher zählen und bei Auffälligkeit Alarm schlagen */
export async function auffaellig(aktion: Aktion): Promise<void> {
  const a = ALARM[aktion]
  if (!a) return
  const unauffaellig = await rpc<boolean>('rate_limit', { p_schluessel: `gesamt:${aktion}`, p_max: a.max, p_sekunden: a.sekunden })
  if (unauffaellig) return
  console.warn(`[alarm] mehr als ${a.max} ${a.text} in ${a.sekunden / 60} Minuten`)
  const ersteMeldung = await rpc<boolean>('rate_limit', { p_schluessel: `alarm:${aktion}`, p_max: 1, p_sekunden: 60 * 60 })
  const an = process.env.ALARM_EMAIL
  if (!ersteMeldung || !an) return
  const text =
    `Auf der Kampagnenseite gab es mehr als ${a.max} ${a.text} in ${a.sekunden / 60} Minuten.\n\n` +
    'Die Seite bremst Angreifer automatisch aus. Du musst nichts tun, solange echte Teilnehmende nicht klagen.\n' +
    'Hält es an: Angela Bescheid geben (Cloudflare kann die Seite zusätzlich abschirmen).\n\n' +
    'Diese Mail kommt höchstens einmal pro Stunde.'
  try {
    await schicke(an, { betreff: `Alarm: viele ${a.text}`, text, html: `<p>${text.replace(/\n/g, '<br>')}</p>` })
  } catch (e) {
    console.error('[alarm] Mail nicht verschickt:', (e as Error).message)
  }
}
