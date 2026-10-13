'use server'

import { createClient } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'
import { adminSupabase } from '@/lib/admin/supabase'
import { brauchtZweiFaktor, istAdminEmail, verlangeAnmeldung } from '@/lib/admin/zugang'
import * as eingabe from '@/lib/eingaben'
import { appUrl, schicke } from '@/lib/mail'
import { adminZugangsMail } from '@/lib/mailtexte'
import { erlaubt, fehlversuch, gesperrt } from '@/lib/schutz'
import { menschGeprueft } from '@/lib/turnstile'

/**
 * Anmeldung für den Admin-Bereich: E-Mail + Passwort, danach immer ein 6-stelliger
 * Code aus der Authenticator-App (2FA). Konten entstehen nur über „Zugang anfordern“
 * und nur für Adressen aus ADMIN_EMAILS — Selbst-Registrierung ist in Supabase abgeschaltet.
 */
export type Zustand = { fehler?: string; ok?: string }
const ZU_VIELE = 'Zu viele Versuche. Bitte warte eine Viertelstunde.'
const KEIN_MENSCH = 'Die Sicherheitsprüfung hat nicht geklappt. Bitte warte einen Moment und versuch es noch einmal.'
const FALSCH = 'E-Mail-Adresse oder Passwort stimmt nicht.'

async function weiterNachLogin(sb: Awaited<ReturnType<typeof adminSupabase>>): Promise<never> {
  const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel()
  redirect(data?.nextLevel === 'aal2' ? '/admin/2fa' : '/admin/2fa/einrichten')
}

export async function anmelden(_: Zustand, form: FormData): Promise<Zustand> {
  if (await gesperrt('anmelden')) return { fehler: ZU_VIELE }
  if (!(await menschGeprueft(form))) return { fehler: KEIN_MENSCH }
  const email = eingabe.email(form.get('email'))
  const passwort = String(form.get('passwort') ?? '')
  if (!email || !istAdminEmail(email) || passwort.length < 12 || passwort.length > 200) {
    await fehlversuch('anmelden')
    return { fehler: FALSCH }
  }
  const sb = await adminSupabase()
  const { error } = await sb.auth.signInWithPassword({ email, password: passwort })
  if (error) {
    await fehlversuch('anmelden')
    console.warn('[admin] Anmeldung fehlgeschlagen')
    return { fehler: FALSCH }
  }
  console.info('[admin] Anmeldung Stufe 1')
  return weiterNachLogin(sb)
}

/** Erstes Mal oder Passwort vergessen: Link per Mail, nur an freigegebene Adressen */
export async function zugangAnfordern(_: Zustand, form: FormData): Promise<Zustand> {
  const antwort = { ok: 'Wenn die Adresse freigegeben ist, kommt gleich eine Mail mit einem Link.' }
  if (!(await erlaubt('zugangAnfordern'))) return { fehler: 'Zu viele Anfragen. Bitte versuch es in einer Stunde noch einmal.' }
  if (!(await menschGeprueft(form))) return { fehler: KEIN_MENSCH }
  const email = eingabe.email(form.get('email'))
  if (!email || !istAdminEmail(email)) return antwort // gleiche Antwort: verrät nicht, welche Adressen gelten

  const dienst = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  let { data, error } = await dienst.auth.admin.generateLink({ type: 'invite', email })
  if (error) ({ data, error } = await dienst.auth.admin.generateLink({ type: 'recovery', email }))
  if (error || !data?.properties?.hashed_token) {
    console.error('[admin] Zugangslink nicht erzeugt:', error?.code)
    return antwort
  }
  const typ = data.properties.verification_type === 'invite' ? 'invite' : 'recovery'
  const link = appUrl(`/admin/zugang?typ=${typ}&token=${encodeURIComponent(data.properties.hashed_token)}`)
  try {
    await schicke(email, adminZugangsMail(link), link)
  } catch (e) {
    console.error('[admin] Zugangsmail nicht verschickt:', (e as Error).message)
  }
  return antwort
}

export async function zugangEinloesen(_: Zustand, form: FormData): Promise<Zustand> {
  if (await gesperrt('anmelden')) return { fehler: ZU_VIELE }
  const token = String(form.get('token') ?? '')
  const typ = form.get('typ') === 'invite' ? 'invite' : 'recovery'
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(token)) return { fehler: 'Dieser Link ist ungültig.' }
  const sb = await adminSupabase()
  const { data, error } = await sb.auth.verifyOtp({ token_hash: token, type: typ })
  if (error || !istAdminEmail(data.user?.email)) {
    await fehlversuch('anmelden')
    if (!error) await sb.auth.signOut()
    return { fehler: 'Dieser Link ist ungültig oder abgelaufen. Fordere bitte einen neuen an.' }
  }
  redirect('/admin/passwort')
}

export async function passwortSetzen(_: Zustand, form: FormData): Promise<Zustand> {
  const { sb } = await verlangeAnmeldung()
  // Ist die Authenticator-App schon verbunden, braucht auch eine Passwort-Änderung den 2FA-Code.
  // Sonst könnte jemand mit Zugriff aufs Postfach (Passwort-vergessen-Link) die Admin aussperren.
  if (await brauchtZweiFaktor(sb)) return { fehler: 'Bitte zuerst den Code aus deiner Authenticator-App eingeben.' }
  const passwort = String(form.get('passwort') ?? '')
  if (passwort.length < 12 || passwort.length > 200) return { fehler: 'Das Passwort braucht mindestens 12 Zeichen.' }
  if (passwort !== form.get('wiederholung')) return { fehler: 'Die beiden Eingaben stimmen nicht überein.' }
  const { error } = await sb.auth.updateUser({ password: passwort })
  if (error) {
    const schwach = /weak|pwned|leaked/i.test(error.message)
    return { fehler: schwach ? 'Dieses Passwort ist zu schwach oder bekannt geworden. Bitte nimm ein anderes.' : 'Das hat nicht geklappt. Bitte noch einmal.' }
  }
  console.info('[admin] Passwort gesetzt')
  return weiterNachLogin(sb)
}

/** 2FA einrichten, Schritt 1: QR-Code für die Authenticator-App erzeugen */
export async function zweiFaktorStarten(): Promise<{ factorId?: string; qr?: string; schluessel?: string; fehler?: string }> {
  const { sb } = await verlangeAnmeldung()
  const { data: faktoren } = await sb.auth.mfa.listFactors()
  if (faktoren?.totp.length) redirect('/admin/2fa')
  // Halb angefangene Einrichtungen aufräumen
  for (const f of faktoren?.all ?? []) if (f.status === 'unverified') await sb.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Admin ${Date.now()}`, issuer: 'Fair für Kinder' })
  if (error || !data) return { fehler: 'Das hat nicht geklappt. Bitte lade die Seite neu.' }
  return { factorId: data.id, qr: data.totp.qr_code, schluessel: data.totp.secret }
}

/** 2FA einrichten, Schritt 2 — und bei jeder Anmeldung: 6-stelligen Code prüfen */
export async function zweiFaktorPruefen(_: Zustand, form: FormData): Promise<Zustand> {
  if (await gesperrt('zweiFaktor')) return { fehler: ZU_VIELE }
  const { sb } = await verlangeAnmeldung()
  const code = String(form.get('code') ?? '').replace(/\s/g, '')
  if (!/^\d{6}$/.test(code)) return { fehler: 'Der Code hat 6 Ziffern.' }
  let factorId = String(form.get('factorId') ?? '')
  if (!factorId) {
    const { data } = await sb.auth.mfa.listFactors()
    factorId = data?.totp[0]?.id ?? ''
  }
  if (!factorId) redirect('/admin/2fa/einrichten')
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code })
  if (error) {
    await fehlversuch('zweiFaktor')
    return { fehler: 'Der Code stimmt nicht. Nimm den aktuellen aus der App.' }
  }
  console.info('[admin] Anmeldung mit 2FA')
  redirect(form.get('weiter') === '/admin/passwort' ? '/admin/passwort' : '/admin')
}

export async function abmelden(): Promise<void> {
  const sb = await adminSupabase()
  await sb.auth.signOut()
  redirect('/admin/anmelden')
}
