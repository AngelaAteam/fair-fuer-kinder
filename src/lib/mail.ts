import 'server-only'
import nodemailer from 'nodemailer'
import type { Mail } from './mailtexte'

/**
 * Versand über Google Workspace (SMTP). Absender kommt nur aus Umgebungsvariablen.
 * Testbetrieb: Adressen @example.com gibt es nicht — der Link landet dann nur im Server-Protokoll.
 */
export async function schicke(an: string, mail: Mail, testLink?: string): Promise<void> {
  if (process.env.APP_UMGEBUNG !== 'live' && /@example\.com$/i.test(an)) {
    console.info(`[mail:test] „${mail.betreff}“ übersprungen${testLink ? ` · Link: ${testLink}` : ''}`)
    return
  }
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })
  await transport.sendMail({
    from: { name: process.env.MAIL_ABSENDER_NAME ?? 'Fair für Kinder', address: process.env.MAIL_ABSENDER_ADRESSE ?? '' },
    replyTo: process.env.MAIL_ANTWORT_AN || undefined,
    to: an,
    subject: mail.betreff,
    text: mail.text,
    html: mail.html,
  })
}

/** Öffentliche Adresse der Seite — nur aus der Umgebungsvariable, nie fest im Code */
export function appUrl(pfad: string): string {
  const basis = process.env.APP_URL
  if (!basis) throw new Error('APP_URL fehlt')
  return new URL(pfad, basis).toString()
}
