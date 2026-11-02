import { timingSafeEqual } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { abgeordneteAbgleichen, domainsAbgleichen } from '@/lib/liste'

/**
 * Wird alle 15 Minuten vom Server-Timer aufgerufen (betrieb/fair-fuer-kinder-listen.timer).
 * Nur mit dem Geheimnis LISTEN_GEHEIMNIS — sonst „nicht gefunden“, damit niemand von außen
 * den Abgleich anstoßen (und Google mit Anfragen fluten) kann.
 */
function erlaubt(kopf: string | null): boolean {
  const soll = process.env.LISTEN_GEHEIMNIS ?? ''
  const ist = (kopf ?? '').replace(/^Bearer /, '')
  return soll.length >= 32 && ist.length === soll.length && timingSafeEqual(Buffer.from(ist), Buffer.from(soll))
}

export async function POST(request: Request) {
  if (!erlaubt(request.headers.get('authorization'))) return new Response('Not Found', { status: 404 })
  const ergebnisse = [await domainsAbgleichen(), await abgeordneteAbgleichen()]
  revalidateTag('listen', 'max')
  console.info('[liste] Abgleich:', ergebnisse.map((e) => e.meldung).join(' | '))
  return Response.json(ergebnisse)
}
