'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { rpc } from '@/lib/db'
import * as eingabe from '@/lib/eingaben'
import { appUrl, schicke } from '@/lib/mail'
import { bestaetigungsMail, eingangsMail } from '@/lib/mailtexte'
import { PARTEIEN } from '@/lib/parteien'
import { auffaellig, erlaubt, fehlversuch, fingerabdruck, gesperrt, schluesselGesperrt, schluesselZaehlen } from '@/lib/schutz'
import { eintragInsSheet, rueckzugInsSheet } from '@/lib/sheet'
import { istToken, neuesToken, tokenHash } from '@/lib/tokens'
import { menschGeprueft } from '@/lib/turnstile'

/**
 * Alle Formulare der öffentlichen Seite. Server Actions prüfen selbst, dass die
 * Anfrage von der eigenen Seite kommt (Schutz gegen CSRF).
 */
export type Zustand = { fehler?: string; werte?: Record<string, string> }

const KEIN_MENSCH = 'Die Sicherheitsprüfung hat nicht geklappt. Bitte warten Sie einen Moment und senden Sie das Formular noch einmal ab.'
const ZU_VIELE = 'Zu viele Versuche. Bitte warten Sie eine Viertelstunde und versuchen Sie es dann noch einmal.'

/**
 * Schritt 1: Name, Partei, E-Mail, Satz. Noch unbestätigt — erst der Klick auf den Link in der Mail zählt.
 * Geprüft (Domain offiziell? Name auf der Liste?) wird später im Google Sheet, vor der Veröffentlichung.
 */
export async function eintragen(_: Zustand, form: FormData): Promise<Zustand> {
  const werte = {
    name: String(form.get('name') ?? '').slice(0, 200),
    partei: String(form.get('partei') ?? '').slice(0, 100),
    email: String(form.get('email') ?? '').slice(0, 254),
    satz: String(form.get('satz') ?? '').slice(0, eingabe.SATZ_MAX),
  }
  if (!(await erlaubt('eintragen'))) return { fehler: ZU_VIELE, werte }
  if (!(await menschGeprueft(form))) return { fehler: KEIN_MENSCH, werte }

  const name = eingabe.text(werte.name, 200)
  const partei = (PARTEIEN as readonly string[]).includes(werte.partei) ? werte.partei : null
  const email = eingabe.email(werte.email)
  const satz = eingabe.text(String(form.get('satz') ?? '').slice(0, 2000), eingabe.SATZ_MAX)
  if (!name || name.length < 3) return { fehler: 'Bitte geben Sie Ihren Vor- und Nachnamen an.', werte }
  if (!partei) return { fehler: 'Bitte wählen Sie Ihre Partei.', werte }
  if (!email) return { fehler: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.', werte }
  if (!satz) return { fehler: `Bitte vervollständigen Sie den Satz (höchstens ${eingabe.SATZ_MAX} Zeichen).`, werte }
  if (form.get('einwilligung') !== 'ja') return { fehler: 'Bitte stimmen Sie der Veröffentlichung zu, sonst können wir Ihren Satz nicht zeigen.', werte }

  // Höchstens 3 Bestätigungsmails pro Adresse und Stunde — niemand kann so fremde Postfächer fluten
  const proAdresse = `mail:${fingerabdruck(email)}`
  if (await schluesselGesperrt(proAdresse, 3, 60 * 60)) {
    return { fehler: 'An diese Adresse haben wir gerade schon mehrere Mails geschickt. Bitte prüfen Sie Ihr Postfach (auch den Spam-Ordner).', werte }
  }

  const doi = neuesToken()
  await rpc<string>('eintrag_anlegen', { p_name: name, p_partei: partei, p_email: email, p_satz: satz, p_doi_hash: tokenHash(doi) })
  await schluesselZaehlen(proAdresse, 3, 60 * 60)
  await auffaellig('eintragen')
  const link = appUrl(`/bestaetigen/${doi}`)
  try {
    await schicke(email, bestaetigungsMail(name, satz, link), link)
  } catch (e) {
    console.error('[mail] Bestätigung nicht verschickt:', (e as Error).message)
    return { fehler: 'Die Mail konnte gerade nicht verschickt werden. Bitte versuchen Sie es gleich noch einmal.', werte }
  }
  redirect('/mitmachen/postfach')
}

/** Schritt 2: Klick auf „Jetzt bestätigen“ (nicht schon beim Öffnen — Spamfilter öffnen Links automatisch) */
export async function bestaetigen(_: Zustand, form: FormData): Promise<Zustand> {
  const token = String(form.get('token') ?? '')
  if (await gesperrt('bestaetigen')) return { fehler: ZU_VIELE }
  if (!istToken(token)) return { fehler: 'Dieser Link ist ungültig.' }

  const rueckzug = neuesToken()
  const [r] = await rpc<{ ergebnis: string; id: string; name: string; partei: string; email: string; satz: string; eingereicht_am: string }[]>(
    'eintrag_bestaetigen',
    { p_doi_hash: tokenHash(token), p_rueckzug_hash: tokenHash(rueckzug) },
  )
  const meldungen: Record<string, string> = {
    ungueltig: 'Dieser Link ist ungültig. Bitte nutzen Sie den Link aus der neuesten Mail.',
    abgelaufen: 'Dieser Link ist abgelaufen. Bitte tragen Sie sich unter „Mitmachen“ noch einmal ein.',
    erledigt: 'Ihr Eintrag ist bereits bestätigt. Danke!',
  }
  if (r.ergebnis !== 'ok') {
    if (r.ergebnis === 'ungueltig') await fehlversuch('bestaetigen')
    return { fehler: meldungen[r.ergebnis] ?? 'Das hat nicht geklappt.' }
  }

  const link = appUrl(`/zurueckziehen/${rueckzug}`)
  try {
    await schicke(r.email, eingangsMail(r.name, r.satz, link), link)
  } catch (e) {
    console.error('[mail] Eingangsbestätigung nicht verschickt:', (e as Error).message)
  }
  // Sofort ins Google Sheet; klappt das nicht, trägt der Timer es nach
  await eintragInsSheet(r)
  redirect('/danke')
}

export async function zurueckziehen(_: Zustand, form: FormData): Promise<Zustand> {
  const token = String(form.get('token') ?? '')
  if (await gesperrt('zurueckziehen')) return { fehler: ZU_VIELE }
  if (!istToken(token)) return { fehler: 'Dieser Link ist ungültig.' }
  const [{ ergebnis, id }] = await rpc<{ ergebnis: string; id: string | null }[]>('zurueckziehen', { p_rueckzug_hash: tokenHash(token) })
  if (ergebnis === 'ungueltig') {
    await fehlversuch('zurueckziehen')
    return { fehler: 'Dieser Link ist ungültig.' }
  }
  updateTag('stimmen') // sofort aus der öffentlichen Liste
  // Auch im Google Sheet sofort löschen; klappt das nicht, holt der Timer es nach
  if (ergebnis === 'ok' && id) await rueckzugInsSheet(id)
  redirect('/zurueckziehen/erledigt')
}
