import 'server-only'
import { headers } from 'next/headers'

/**
 * Prüft das Ergebnis von Cloudflare Turnstile (Captcha) auf dem Server.
 * Ohne gültige Antwort von Cloudflare geht nichts durch — auch nicht, wenn jemand
 * das Formular am Browser vorbei direkt abschickt.
 */
export async function menschGeprueft(form: FormData): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET
  if (!secret) {
    console.error('[turnstile] TURNSTILE_SECRET fehlt')
    return process.env.NODE_ENV !== 'production' // lokal ohne Schlüssel weiterarbeiten können, live niemals
  }
  const antwort = form.get('cf-turnstile-response')
  if (typeof antwort !== 'string' || antwort.length === 0 || antwort.length > 2048) return false

  const daten = new URLSearchParams({ secret, response: antwort })
  const ip = (await headers()).get(process.env.IP_HEADER || 'x-real-ip')
  if (ip) daten.set('remoteip', ip)
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: daten,
      signal: AbortSignal.timeout(8000),
    })
    const ergebnis = (await r.json()) as { success: boolean; hostname?: string }
    if (!ergebnis.success) return false
    // Live: Die Antwort muss für UNSERE Seite ausgestellt sein, nicht für eine fremde
    if (process.env.APP_UMGEBUNG === 'live' && ergebnis.hostname !== new URL(process.env.APP_URL ?? 'http://x').hostname) return false
    return true
  } catch (e) {
    console.error('[turnstile] Prüfung nicht erreichbar:', (e as Error).message)
    return false
  }
}

export const turnstileSiteKey = () => process.env.TURNSTILE_SITE_KEY ?? ''
