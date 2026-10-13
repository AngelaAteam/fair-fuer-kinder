import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/**
 * Supabase im Namen der angemeldeten Admin-Person.
 * Cookie-Regeln werden hier erzwungen, egal was die Bibliothek vorschlägt:
 * __Host- = nur HTTPS, nur genau diese Domain (nicht *.ateam.berlin), Pfad /;
 * HttpOnly = kein JavaScript im Browser kommt dran; SameSite=Strict = keine Anfragen von fremden Seiten.
 */
export const ADMIN_COOKIE = '__Host-ffk-admin'
export const STRENGE_COOKIES = { httpOnly: true, secure: true, sameSite: 'strict', path: '/' } as const

export async function adminSupabase() {
  const speicher = await cookies()
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    cookieOptions: { name: ADMIN_COOKIE, ...STRENGE_COOKIES },
    cookies: {
      getAll: () => speicher.getAll(),
      setAll: (neu) => {
        try {
          neu.forEach(({ name, value, options }) => speicher.set(name, value, { ...options, ...STRENGE_COOKIES, domain: undefined }))
        } catch {
          // In Server-Komponenten darf man keine Cookies setzen; der Proxy erneuert die Sitzung
        }
      },
    },
  })
}
