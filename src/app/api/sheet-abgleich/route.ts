import { timingSafeEqual } from 'node:crypto'
import { sheetNachziehen } from '@/lib/sheet'

/**
 * Wird alle 15 Minuten vom Server-Timer aufgerufen (betrieb/fair-fuer-kinder-sheet.timer) und trägt
 * nach, was beim ersten Versuch nicht ins Google Sheet kam (Registrierungen, Zitate, Löschungen). Nur mit LISTEN_GEHEIMNIS; von außen sperrt
 * nginx den Pfad ohnehin.
 */
function erlaubt(kopf: string | null): boolean {
  const soll = process.env.LISTEN_GEHEIMNIS ?? ''
  const ist = (kopf ?? '').replace(/^Bearer /, '')
  return soll.length >= 32 && ist.length === soll.length && timingSafeEqual(Buffer.from(ist), Buffer.from(soll))
}

export async function POST(request: Request) {
  if (!erlaubt(request.headers.get('authorization'))) return new Response('Not Found', { status: 404 })
  const r = await sheetNachziehen()
  if (r.eingetragen || r.zitate || r.geloescht || r.offen) console.info(`[sheet] nachgezogen: ${r.eingetragen} neu, ${r.zitate} Zitate, ${r.geloescht} Löschungen, ${r.offen} offen`)
  return Response.json(r)
}
