import 'server-only'
import { db, rpc } from '../db'
import { zugelasseneDomains } from '../liste'
import { appUrl, schicke } from '../mail'
import { einladungsMail, erinnerungsMail } from '../mailtexte'

export type Art = 'einladung' | 'erinnerung'
export type Versandergebnis = 'ok' | 'hat_teilgenommen' | 'keine_email' | 'mailfehler' | 'laeuft'
type Person = { id: string; name: string; email: string | null }

async function hatTeilgenommen(id: string): Promise<boolean> {
  const { count } = await db()
    .from('teilnahmen')
    .select('id', { count: 'exact', head: true })
    .eq('abgeordnete_id', id)
    .in('status', ['bestaetigt', 'eingereicht', 'freigegeben'])
  return (count ?? 0) > 0
}

/** Einladung oder Erinnerung an eine Person mit hinterlegter Adresse */
export async function einladungSenden(person: Person, art: Art): Promise<Versandergebnis> {
  if (!person.email) return 'keine_email'
  if (await hatTeilgenommen(person.id)) return 'hat_teilgenommen'
  // Doppelklick / zweiter Versand-Lauf: Diese Person wird gerade schon angeschrieben
  if (!(await rpc<boolean | null>('versand_reservieren', { p_id: person.id }))) return 'laeuft'

  const vorlage = art === 'erinnerung' ? erinnerungsMail : einladungsMail
  const mail = vorlage({
    name: person.name,
    link: appUrl('/mitmachen'),
    absender: process.env.MAIL_ABSENDER_NAME ?? 'Fair für Kinder',
    domains: await zugelasseneDomains(),
  })
  try {
    await schicke(person.email, mail)
  } catch (e) {
    console.error(`[versand] ${art} nicht verschickt:`, (e as Error).message)
    await db().from('abgeordnete').update({ versand_sperre: null }).eq('id', person.id)
    return 'mailfehler'
  }
  const feld = art === 'erinnerung' ? 'erinnerung_versendet_am' : 'einladung_versendet_am'
  await db().from('abgeordnete').update({ [feld]: new Date().toISOString() }).eq('id', person.id)
  return 'ok'
}

export const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
