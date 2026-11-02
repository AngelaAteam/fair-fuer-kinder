'use server'

import { updateTag } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { domainZugelassen } from '@/lib/adresse'
import { rpc } from '@/lib/db'
import * as eingabe from '@/lib/eingaben'
import { appUrl, schicke } from '@/lib/mail'
import { bestaetigungsMail, eingangsMail } from '@/lib/mailtexte'
import { zugelasseneDomains } from '@/lib/liste'
import { fehlversuch, fingerabdruck, gesperrt, schluesselGesperrt, schluesselZaehlen } from '@/lib/schutz'
import { SITZUNG } from '@/lib/sitzung'
import { istToken, neuesToken, tokenHash } from '@/lib/tokens'
import { menschGeprueft } from '@/lib/turnstile'

/**
 * Alle Formulare der öffentlichen Seite. Server Actions prüfen selbst, dass die
 * Anfrage von der eigenen Seite kommt (Schutz gegen CSRF); das Sitzungs-Cookie
 * ist zusätzlich SameSite=Strict.
 */
export type Zustand = { fehler?: string; werte?: Record<string, string> }

const KEIN_MENSCH = 'Die Sicherheitsprüfung hat nicht geklappt. Bitte warten Sie einen Moment und senden Sie das Formular noch einmal ab.'
const ZU_VIELE = 'Zu viele Versuche. Bitte warten Sie eine Viertelstunde und versuchen Sie es dann noch einmal.'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/**
 * Schritt 2: Name aus der Liste + E-Mail-Adresse mit zugelassener Domain.
 * Erst der Klick auf den Link in der Mail beweist, dass die Person dieses Postfach nutzt.
 */
export async function mitmachen(_: Zustand, form: FormData): Promise<Zustand> {
  const werte = {
    person: String(form.get('person') ?? '').slice(0, 36),
    suche: String(form.get('suche') ?? '').slice(0, 100),
    email: String(form.get('email') ?? '').slice(0, 254),
  }
  if (await gesperrt('mitmachen')) return { fehler: ZU_VIELE, werte }
  if (!(await menschGeprueft(form))) return { fehler: KEIN_MENSCH, werte }

  if (!UUID.test(werte.person)) return { fehler: 'Bitte wählen Sie Ihren Namen aus der Liste.', werte }
  const email = eingabe.email(werte.email)
  if (!email) return { fehler: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.', werte }
  const domains = await zugelasseneDomains()
  if (!domainZugelassen(email, domains)) {
    await fehlversuch('mitmachen')
    return {
      fehler: `Mitmachen können nur Abgeordnete und ihre Büros. Bitte nutzen Sie ${domains.length === 1 ? `Ihre Adresse @${domains[0]}` : `eine Adresse von ${domains.map((d) => '@' + d).join(' oder ')}`}.`,
      werte,
    }
  }

  // Höchstens 3 Bestätigungsmails pro Adresse und 5 pro Person in der Stunde:
  // So lässt sich weder ein Postfach fluten noch eine echte Anmeldung dauernd verdrängen.
  const proAdresse = `mail:${fingerabdruck(email)}`
  const proPerson = `person:${werte.person}`
  if ((await schluesselGesperrt(proAdresse, 3, 60 * 60)) || (await schluesselGesperrt(proPerson, 5, 60 * 60))) {
    return { fehler: 'Wir haben gerade schon mehrere Mails dazu verschickt. Bitte prüfen Sie Ihr Postfach (auch den Spam-Ordner) oder versuchen Sie es in einer Stunde.', werte }
  }

  const doi = neuesToken()
  const [r] = await rpc<{ ergebnis: string; abgeordnete_name: string | null }[]>('teilnahme_anfragen', {
    p_abgeordnete_id: werte.person,
    p_email: email,
    p_doi_hash: tokenHash(doi),
  })
  if (r.ergebnis === 'unbekannt') {
    await fehlversuch('mitmachen')
    return { fehler: 'Bitte wählen Sie Ihren Namen aus der Liste.', werte }
  }
  if (r.ergebnis === 'vergeben') {
    const kontakt = process.env.MAIL_ANTWORT_AN ? ` an ${process.env.MAIL_ANTWORT_AN}` : ''
    return {
      fehler: `Für ${r.abgeordnete_name} liegt bereits ein bestätigter Eintrag vor. Falls das nicht Sie oder Ihr Büro waren, schreiben Sie uns bitte${kontakt}.`,
      werte,
    }
  }

  await schluesselZaehlen(proAdresse, 3, 60 * 60)
  await schluesselZaehlen(proPerson, 5, 60 * 60)
  const link = appUrl(`/bestaetigen/${doi}`)
  try {
    await schicke(email, bestaetigungsMail(r.abgeordnete_name ?? '', link), link)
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
    abgelaufen: 'Dieser Link ist abgelaufen. Bitte melden Sie sich unter „Mitmachen“ noch einmal an.',
    vergeben: 'Für diesen Namen hat inzwischen schon jemand anderes bestätigt. Bitte schreiben Sie uns, falls das nicht Sie oder Ihr Büro waren.',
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
