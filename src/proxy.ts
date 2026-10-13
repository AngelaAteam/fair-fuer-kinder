import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Erstes Schloss vor dem Admin-Bereich: erneuert die Login-Sitzung und schickt
 * Nicht-Angemeldete zur Anmeldung. Das zweite Schloss (inkl. 2FA-Prüfung) sitzt
 * in jeder Admin-Seite und -Aktion selbst — der Proxy allein ist kein Zugriffsschutz.
 */
const OFFEN = ['/admin/anmelden', '/admin/zugang', '/admin/zugang-anfordern']
const STRENG = { httpOnly: true, secure: true, sameSite: 'strict', path: '/' } as const

export async function proxy(request: NextRequest) {
  let antwort = NextResponse.next({ request })
  if (process.env.NODE_ENV === 'development' && process.env.ADMIN_VORSCHAU === '1') return antwort

  const sb = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    cookieOptions: { name: '__Host-ffk-admin', ...STRENG },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (neu, kopfzeilen) => {
        neu.forEach(({ name, value }) => request.cookies.set(name, value))
        antwort = NextResponse.next({ request })
        neu.forEach(({ name, value, options }) => antwort.cookies.set(name, value, { ...options, ...STRENG, domain: undefined }))
        Object.entries(kopfzeilen ?? {}).forEach(([k, v]) => antwort.headers.set(k, v))
      },
    },
  })
  const {
    data: { user },
  } = await sb.auth.getUser()

  if (!user && !OFFEN.some((p) => request.nextUrl.pathname.startsWith(p))) {
    // Öffentliche Adresse statt interner (hinter nginx wäre es localhost)
    return NextResponse.redirect(new URL('/admin/anmelden', process.env.APP_URL ?? request.nextUrl.origin))
  }
  antwort.headers.set('Cache-Control', 'no-store')
  return antwort
}

export const config = { matcher: ['/admin/:path*'] }
