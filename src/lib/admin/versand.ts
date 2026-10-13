import 'server-only'
import { codeAnzeigen, codeHash, neuerCode } from '../codes'
import { db, rpc } from '../db'
import { appUrl, schicke } from '../mail'
import { einladungsMail, erinnerungsMail, neuerCodeMail } from '../mailtexte'

export type Art = 'einladung' | 'erinnerung' | 'neu'
export type Versandergebnis = 'ok' | 'hat_teilgenommen' | 'keine_email' | 'mailfehler' | 'laeuft'
type Person = { id: string; name: string; email: string | null }

const VORLAGEN = { einladung: einladungsMail, erinnerung: erinnerungsMail, neu: neuerCodeMail }

async function hatTeilgenommen(id: string): Promise<boolean> {
  const { count } = await db()
    .from('teilnahmen')
    .select('id', { count: 'exact', head: true })
    .eq('abgeordnete_id', id)
    .in('status', ['bestaetigt', 'eingereicht', 'freigegeben'])
  return (count ?? 0) > 0
}

/**
 * Erzeugt einen frischen Code und schickt ihn per Mail. Den Klartext gibt es nur in
 * diesem Moment; gespeichert wird nur der Fingerabdruck.
 * Reihenfolge: erst Mail, dann speichern. Scheitert die Mail, bleibt der alte Code gültig.
 */
export async function codeSenden(person: Person, art: Art, an?: string): Promise<Versandergebnis> {
  const ziel = an ?? person.email
  if (!ziel) return 'keine_email'
  if (await hatTeilgenommen(person.id)) return 'hat_teilgenommen'
  // Doppelklick / zweiter Versand-Lauf: Diese Person wird gerade schon angeschrieben
  if (!(await rpc<boolean | null>('versand_reservieren', { p_id: person.id }))) return 'laeuft'

  const code = neuerCode()
  const link = appUrl(`/mitmachen#code=${code}`)
  const mail = VORLAGEN[art]({ name: person.name, code: codeAnzeigen(code), link, absender: process.env.MAIL_ABSENDER_NAME ?? 'Fair für Kinder' })
  try {
    await schicke(ziel, mail, link)
  } catch (e) {
    console.error(`[versand] ${art} nicht verschickt:`, (e as Error).message)
    await db().from('abgeordnete').update({ versand_sperre: null }).eq('id', person.id) // gleich erneut versuchen dürfen
    return 'mailfehler'
  }
  const ergebnis = await rpc<string>('code_neu', {
    p_abgeordnete_id: person.id,
    p_code_hash: codeHash(code, process.env.CODE_GEHEIMNIS ?? ''),
    p_hinweis: code.slice(0, 2),
  })
  if (ergebnis !== 'ok') return 'hat_teilgenommen'

  const jetzt = new Date().toISOString()
  const feld = art === 'erinnerung' ? { erinnerung_versendet_am: jetzt } : { einladung_versendet_am: jetzt }
  await db().from('abgeordnete').update(feld).eq('id', person.id).is(Object.keys(feld)[0], null)
  return 'ok'
}

/** Neuer Code ohne Mail — nur für den Brief-Export. Liefert den Klartext für den Brief. */
export async function codeFuerBrief(personId: string): Promise<string | null> {
  if (await hatTeilgenommen(personId)) return null
  const code = neuerCode()
  const ergebnis = await rpc<string>('code_neu', {
    p_abgeordnete_id: personId,
    p_code_hash: codeHash(code, process.env.CODE_GEHEIMNIS ?? ''),
    p_hinweis: code.slice(0, 2),
  })
  return ergebnis === 'ok' ? codeAnzeigen(code) : null
}

export const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
