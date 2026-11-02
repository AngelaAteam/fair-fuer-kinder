import 'server-only'
import { cookies } from 'next/headers'
import { istToken, tokenHash } from './tokens'
import { rpc } from './db'

// __Host- erzwingt: nur über HTTPS, nur für genau diese Domain (nicht *.ateam.berlin), Pfad /
export const SITZUNG = '__Host-ffk_sitzung'

/** Wer gerade seinen Satz schreibt — Name und Partei kommen aus dem eingelösten Code */
export async function ladeSitzung(): Promise<{ name: string; partei: string } | null> {
  const token = (await cookies()).get(SITZUNG)?.value ?? ''
  if (!istToken(token)) return null
  const [person] = await rpc<{ abgeordnete_name: string; partei: string }[]>('sitzung_laden', { p_sitzung_hash: tokenHash(token) })
  return person ? { name: person.abgeordnete_name, partei: person.partei } : null
}
