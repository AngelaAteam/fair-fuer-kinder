'use server'

import { updateTag } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { codeHash, codeNormalisieren, istToken, neuesToken, tokenHash } from '@/lib/codes'
import { db, rpc } from '@/lib/db'
import * as eingabe from '@/lib/eingaben'
import { appUrl, schicke } from '@/lib/mail'
import { bestaetigungsMail, eingangsMail } from '@/lib/mailtexte'
import { erlaubt, fehlversuch, gesperrt, schluesselGesperrt, schluesselZaehlen } from '@/lib/schutz'
import { SITZUNG } from '@/lib/sitzung'
import { menschGeprueft } from '@/lib/turnstile'

/**
 * Alle Formulare der öffentlichen Seite. Server Actions prüfen selbst, dass die
 * Anfrage von der eigenen Seite kommt (Schutz gegen CSRF); das Sitzungs-Cookie
 * ist zusätzlich SameSite=Strict.
 */
export type Zustand = { fehler?: string; werte?: Record<string, string> }

const KEIN_MENSCH = 'Die Sicherheitsprüfung hat nicht geklappt. Bitte warten Sie einen Moment und senden Sie das Formular noch einmal ab.'
const ZU_VIELE = 'Zu viele Versuche. Bitte warten Sie eine Viertelstunde und versuchen Sie es dann noch einmal.'

export async function codeEinreichen(_: Zustand, form: FormData): Promise<Zustand> {
  const werte = { code: String(form.get('code') ?? '').slice(0, 20), email: String(form.get('email') ?? '').slice(0, 254) }
  if (await gesperrt('code')) return { fehler: ZU_VIELE, werte }
  if (!(await menschGeprueft(form))) return { fehler: KEIN_MENSCH, werte }

  const code = codeNormalisieren(werte.code)
  const email = eingabe.email(werte.email)
  // Tippfehler im Format zählen nicht als Fehlversuch — sie verraten nichts über gültige Codes
  if (!code) return { fehler: 'Der Code hat 8 Zeichen aus Buchstaben und Ziffern. Bitte prüfen Sie Ihre Eingabe.', werte }
  if (!email) return { fehler: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.', werte }

  const hash = codeHash(code, process.env.CODE_GEHEIMNIS ?? '')
  // Pro Code höchstens 5 Bestätigungsmails pro Stunde: Wer einen fremden Code kennt,
  // kann so weder Postfächer fluten noch die echte Bestätigung dauernd verdrängen.
  const proCode = `codeTreffer:${hash.slice(0, 32)}`
  if (await schluesselGesperrt(proCode, 5, 60 * 60)) return { fehler: 'Für diesen Code wurden gerade schon mehrere Mails verschickt. Bitte prüfen Sie Ihr Postfach oder versuchen Sie es in einer Stunde.', werte }

  const doi = neuesToken()
  const [treffer] = await rpc<{ teilnahme_id: string; abgeordnete_name: string }[]>('code_einreichen', {
    p_code_hash: hash,
    p_email: email,
    p_doi_hash: tokenHash(doi),
  })
  // Absichtlich dieselbe Meldung für „unbekannt“, „schon eingelöst“ und „gesperrt“
  if (!treffer) {
    await fehlversuch('code')
    console.warn('[code] Fehlversuch')
    return {
      fehler: 'Dieser Code ist ungültig oder wurde schon verwendet. Haben Sie ihn schon eingelöst, nutzen Sie bitte den Link in Ihrer Bestätigungs-Mail.',
      werte,
    }
  }

  await schluesselZaehlen(proCode, 5, 60 * 60)
  const link = appUrl(`/bestaetigen/${doi}`)
  try {
    await schicke(email, bestaetigungsMail(treffer.abgeordnete_name, link), link)
  } catch (e) {
    console.error('[mail] Bestätigung nicht verschickt:', (e as Error).message)
    return { fehler: 'Die Mail konnte gerade nicht verschickt werden. Bitte versuchen Sie es gleich noch einmal.', werte }
  }
  redirect('/mitmachen/postfach')
}

export async function bestaetigen(_: Zustand, form: FormData): Promise<Zustand> {
  const token = String(form.get('token') ?? '')
  if (await gesperrt('bestaetigen')) return { fehler: ZU_VIELE }
  if (!istToken(token)) return { fehler: 'Dieser Link ist ungültig.' }

  const sitzung = neuesToken()
  const ergebnis = await rpc<string>('doi_bestaetigen', { p_doi_hash: tokenHash(token), p_sitzung_hash: tokenHash(sitzung) })
  const meldungen: Record<string, string> = {
    ungueltig: 'Dieser Link ist ungültig. Bitte nutzen Sie den Link aus der neuesten Mail.',
    abgelaufen: 'Dieser Link ist abgelaufen. Bitte geben Sie Ihren Code noch einmal ein.',
    vergeben: 'Dieser Code wurde inzwischen schon verwendet oder gesperrt.',
    erledigt: 'Sie haben Ihren Satz schon abgeschickt. Danke!',
  }
  if (ergebnis !== 'ok') {
    if (ergebnis === 'ungueltig') await fehlversuch('bestaetigen')
    return { fehler: meldungen[ergebnis] ?? 'Das hat nicht geklappt.' }
  }

  ;(await cookies()).set(SITZUNG, sitzung, { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 2 * 60 * 60 })
  redirect('/satz')
}

export async function satzEinreichen(_: Zustand, form: FormData): Promise<Zustand> {
  const roh = String(form.get('satz') ?? '').slice(0, 2000)
  const werte = { satz: roh.slice(0, eingabe.SATZ_MAX) }
  if (await gesperrt('satz')) return { fehler: ZU_VIELE, werte }

  const satz = eingabe.text(roh, eingabe.SATZ_MAX)
  if (!satz) return { fehler: `Bitte schreiben Sie einen Satz mit höchstens ${eingabe.SATZ_MAX} Zeichen.`, werte }
  if (form.get('einwilligung') !== 'ja') return { fehler: 'Bitte stimmen Sie der Veröffentlichung zu, sonst können wir Ihren Satz nicht zeigen.', werte }

  const speicher = await cookies()
  const sitzung = speicher.get(SITZUNG)?.value ?? ''
  if (!istToken(sitzung)) {
    await fehlversuch('satz')
    return { fehler: 'Ihre Sitzung ist abgelaufen. Bitte öffnen Sie den Link aus Ihrer Bestätigungs-Mail noch einmal.', werte }
  }

  const rueckzug = neuesToken()
  const [eintrag] = await rpc<{ email: string; abgeordnete_name: string }[]>('satz_einreichen', {
    p_sitzung_hash: tokenHash(sitzung),
    p_satz: satz,
    p_rueckzug_hash: tokenHash(rueckzug),
  })
  if (!eintrag) {
    await fehlversuch('satz')
    return { fehler: 'Ihre Sitzung ist abgelaufen. Bitte öffnen Sie den Link aus Ihrer Bestätigungs-Mail noch einmal.', werte }
  }
  speicher.delete(SITZUNG)

  const link = appUrl(`/zurueckziehen/${rueckzug}`)
  try {
    await schicke(eintrag.email, eingangsMail(eintrag.abgeordnete_name, satz, link), link)
  } catch (e) {
    // Der Satz ist gespeichert; die Mail holt die Initiatorin notfalls von Hand nach
    console.error('[mail] Eingangsbestätigung nicht verschickt:', (e as Error).message)
  }
  redirect('/danke')
}

export async function zurueckziehen(_: Zustand, form: FormData): Promise<Zustand> {
  const token = String(form.get('token') ?? '')
  if (await gesperrt('zurueckziehen')) return { fehler: ZU_VIELE }
  if (!istToken(token)) return { fehler: 'Dieser Link ist ungültig.' }
  const ergebnis = await rpc<string>('zurueckziehen', { p_rueckzug_hash: tokenHash(token) })
  if (ergebnis === 'ungueltig') {
    await fehlversuch('zurueckziehen')
    return { fehler: 'Dieser Link ist ungültig.' }
  }
  updateTag('stimmen') // sofort aus der öffentlichen Liste, nicht erst nach Ablauf des Zwischenspeichers
  redirect('/zurueckziehen/erledigt')
}

export async function codeVerloren(_: Zustand, form: FormData): Promise<Zustand> {
  const werte = {
    name: String(form.get('name') ?? '').slice(0, 200),
    partei: String(form.get('partei') ?? '').slice(0, 100),
    email: String(form.get('email') ?? '').slice(0, 254),
  }
  if (!(await erlaubt('codeVerloren'))) return { fehler: 'Zu viele Anfragen. Bitte versuchen Sie es in einer Stunde noch einmal.', werte }
  if (!(await menschGeprueft(form))) return { fehler: KEIN_MENSCH, werte }
  const name = eingabe.text(werte.name, 200)
  const partei = eingabe.text(werte.partei, 100)
  const email = eingabe.email(werte.email)
  if (!name || !partei) return { fehler: 'Bitte geben Sie Ihren Namen und Ihre Partei an.', werte }
  if (!email) return { fehler: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.', werte }

  const { error } = await db().from('code_anfragen').insert({ name, partei, email })
  if (error) {
    console.error('[db] code_anfragen:', error.code)
    return { fehler: 'Das hat gerade nicht geklappt. Bitte versuchen Sie es gleich noch einmal.', werte }
  }
  redirect('/code-verloren/danke')
}
