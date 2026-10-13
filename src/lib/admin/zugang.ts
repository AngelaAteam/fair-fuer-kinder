import 'server-only'
import { redirect } from 'next/navigation'
import { adminSupabase } from './supabase'

/** Nur diese Adressen dürfen in den Admin-Bereich (Umgebungsvariable ADMIN_EMAILS) */
export function istAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false
  const erlaubt = (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
  return erlaubt.includes(email.trim().toLowerCase())
}

/**
 * Nur für die lokale Vorschau beim Entwickeln: Admin-Seiten ohne Login ansehen.
 * In jedem echten Build ist NODE_ENV „production“ — dann ist dieser Weg komplett abgeschaltet.
 */
function vorschau(): boolean {
  return process.env.NODE_ENV === 'development' && process.env.ADMIN_VORSCHAU === '1'
}

/** Angemeldet mit Passwort (Stufe 1), 2FA vielleicht noch offen. Für Passwort- und 2FA-Seiten. */
export async function verlangeAnmeldung() {
  const sb = await adminSupabase()
  const {
    data: { user },
  } = await sb.auth.getUser()
  if (!user || !istAdminEmail(user.email)) redirect('/admin/anmelden')
  return { sb, user }
}

/**
 * Zweites Schloss in jeder Admin-Seite und jeder Admin-Aktion (das erste ist der Proxy):
 * angemeldet, Adresse freigegeben UND 2FA bestätigt.
 */
export async function verlangeAdmin(): Promise<{ email: string }> {
  if (vorschau()) return { email: 'vorschau@localhost' }
  const { sb, user } = await verlangeAnmeldung()
  const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel()
  if (data?.currentLevel !== 'aal2') redirect(data?.nextLevel === 'aal2' ? '/admin/2fa' : '/admin/2fa/einrichten')
  return { email: user.email! }
}

/** Hat die Person schon eine App verbunden, ist aber noch nicht mit 2FA angemeldet? */
export async function brauchtZweiFaktor(sb: Awaited<ReturnType<typeof adminSupabase>>): Promise<boolean> {
  const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel()
  return data?.nextLevel === 'aal2' && data.currentLevel !== 'aal2'
}

export { vorschau as adminVorschau }
