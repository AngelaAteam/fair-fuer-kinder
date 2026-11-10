'use server'

import { cookies } from 'next/headers'
import { rpc } from '@/lib/db'
import * as eingabe from '@/lib/eingaben'
import { schicke } from '@/lib/mail'
import { dankeMail } from '@/lib/mailtexte'
import { PARTEIEN } from '@/lib/parteien'
import { EINWILLIGUNG_VERSION } from '@/lib/einwilligung'
import { auffaellig, erlaubt, fingerabdruck, schluesselGesperrt, schluesselZaehlen } from '@/lib/schutz'
import { eintragInsSheet, zitatInsSheet } from '@/lib/sheet'
import { istToken, neuesToken, tokenHash } from '@/lib/tokens'
import { menschGeprueft } from '@/lib/turnstile'

/**
 * Formulare der öffentlichen Seite. Server Actions prüfen selbst, dass die Anfrage von der
 * eigenen Seite kommt (Schutz gegen CSRF); das Cookie ist zusätzlich SameSite=Strict.
 */
export type Zustand = { fehler?: string; werte?: Record<string, string>; fertig?: boolean; name?: string }

// __Host- erzwingt: nur über HTTPS, nur für genau diese Domain (nicht *.ateam.berlin), Pfad /
const ZITAT_COOKIE = '__Host-ffk_zitat'
const KEIN_MENSCH = 'Die Sicherheitsprüfung hat nicht geklappt. Bitte warten Sie einen Moment und senden Sie das Formular noch einmal ab.'
const ZU_VIELE = 'Zu viele Versuche. Bitte warten Sie eine Viertelstunde und versuchen Sie es dann noch einmal.'

/**
 * Registrierung: Name, Partei, E-Mail, Einwilligung. Wird sofort gespeichert und ins Google Sheet
 * geschrieben; geprüft (Domain offiziell? Name auf der Liste?) wird dort vor der Veröffentlichung.
 */
export async function registrieren(_: Zustand, form: FormData): Promise<Zustand> {
  const werte = {
    name: String(form.get('name') ?? '').slice(0, 200),
    partei: String(form.get('partei') ?? '').slice(0, 100),
    email: String(form.get('email') ?? '').slice(0, 254),
  }
  if (!(await erlaubt('eintragen'))) return { fehler: ZU_VIELE, werte }
  if (!(await menschGeprueft(form))) return { fehler: KEIN_MENSCH, werte }

  const name = eingabe.text(werte.name, 200)
  const partei = (PARTEIEN as readonly string[]).includes(werte.partei) ? werte.partei : null
  const email = eingabe.email(werte.email)
  if (!name || name.length < 3) return { fehler: 'Bitte geben Sie Ihren Vor- und Nachnamen an.', werte }
  if (!partei) return { fehler: 'Bitte wählen Sie Ihre Partei.', werte }
  if (!email) return { fehler: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.', werte }
  if (form.get('einwilligung') !== 'ja') return { fehler: 'Bitte erteilen Sie die Einwilligung.', werte }

  // Höchstens 3 Registrierungen pro Adresse und Stunde — niemand kann so ein fremdes Postfach mit Dankes-Mails fluten
  const proAdresse = `mail:${fingerabdruck(email)}`
  if (await schluesselGesperrt(proAdresse, 3, 60 * 60)) return { fehler: 'Mit dieser Adresse wurde gerade schon mehrfach registriert. Danke!', werte }

  const zitatSchluessel = neuesToken()
  const id = await rpc<string>('eintrag_anlegen', { p_name: name, p_partei: partei, p_email: email, p_zitat_hash: tokenHash(zitatSchluessel), p_einwilligung_version: EINWILLIGUNG_VERSION })
  await schluesselZaehlen(proAdresse, 3, 60 * 60)
  await auffaellig('eintragen')

  // Dieser Browser darf eine Stunde lang ein Zitat zu genau diesem Eintrag nachreichen
  ;(await cookies()).set(ZITAT_COOKIE, zitatSchluessel, { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 60 * 60 })

  try {
    await schicke(email, dankeMail(name))
  } catch (e) {
    console.error('[mail] Dankes-Mail nicht verschickt:', (e as Error).message)
  }
  // Sofort ins Google Sheet; klappt das nicht, trägt der Timer es nach
  await eintragInsSheet({ id, name, partei, email, satz: null, eingereicht_am: new Date().toISOString() })
  return { fertig: true, name }
}

/** Freiwillig: Zitat zur eben gespeicherten Registrierung */
export async function zitatTeilen(_: Zustand, form: FormData): Promise<Zustand> {
  const werte = { satz: String(form.get('satz') ?? '').slice(0, eingabe.SATZ_MAX) }
  const satz = eingabe.text(String(form.get('satz') ?? '').slice(0, 2000), eingabe.SATZ_MAX)
  if (!satz) return { fehler: `Bitte vervollständigen Sie den Satz (höchstens ${eingabe.SATZ_MAX} Zeichen) — oder klicken Sie auf „Nein, danke“.`, werte }

  const speicher = await cookies()
  const schluessel = speicher.get(ZITAT_COOKIE)?.value ?? ''
  const zeitAbgelaufen = { fehler: 'Das hat zu lange gedauert. Ihre Registrierung ist gespeichert — für ein Zitat schreiben Sie uns gern.', werte }
  if (!istToken(schluessel)) return zeitAbgelaufen
  const [r] = await rpc<{ id: string; name: string }[]>('zitat_speichern', { p_zitat_hash: tokenHash(schluessel), p_satz: satz })
  if (!r) return zeitAbgelaufen
  speicher.delete(ZITAT_COOKIE)
  await zitatInsSheet(r.id, satz)
  return { fertig: true }
}
