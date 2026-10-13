import 'server-only'
import { createClient } from '@supabase/supabase-js'

/**
 * Datenbank mit dem Service-Schlüssel. Nur auf dem Server, nie im Browser.
 * Alle Abfragen laufen über feste Funktionen mit Parametern (kein zusammengebautes SQL).
 */
export function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/** Ruft eine Datenbank-Funktion auf; Fehler werden ohne personenbezogene Daten protokolliert */
export async function rpc<T>(funktion: string, parameter: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(funktion, parameter)
  if (error) {
    console.error(`[db] ${funktion} fehlgeschlagen: ${error.code ?? ''} ${error.message}`)
    throw new Error('Datenbankfehler')
  }
  return data as T
}
