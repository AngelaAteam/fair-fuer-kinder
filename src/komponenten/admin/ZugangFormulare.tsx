'use client'

import Image from 'next/image'
import { useActionState, useState, useTransition } from 'react'
import {
  anmelden, passwortSetzen, zugangAnfordern, zugangEinloesen, zweiFaktorPruefen, zweiFaktorStarten, type Zustand,
} from '@/app/admin/zugang-aktionen'
import { Fehler, SendenKnopf } from '../formular'
import { Turnstile } from '../Turnstile'
import { Feld, Hinweis, Knopf } from '../ui'

const start: Zustand = {}

export function AnmeldeFormular({ siteKey }: { siteKey: string }) {
  const [z, aktion] = useActionState(anmelden, start)
  return (
    <form action={aktion} className="flex flex-col gap-5">
      <Fehler text={z.fehler} />
      <Feld id="email" label="E-Mail-Adresse" type="email" autoComplete="username" required />
      <Feld id="passwort" label="Passwort" type="password" autoComplete="current-password" minLength={12} required />
      <Turnstile siteKey={siteKey} neu={z} />
      <SendenKnopf>Anmelden</SendenKnopf>
    </form>
  )
}

export function ZugangAnfordernFormular({ siteKey }: { siteKey: string }) {
  const [z, aktion] = useActionState(zugangAnfordern, start)
  return (
    <form action={aktion} className="flex flex-col gap-5">
      <Hinweis ok={z.ok} fehler={z.fehler} />
      <Feld id="email" label="E-Mail-Adresse" type="email" autoComplete="email" required />
      <Turnstile siteKey={siteKey} neu={z} />
      <SendenKnopf>Link schicken</SendenKnopf>
    </form>
  )
}

export function ZugangEinloesenFormular({ token, typ }: { token: string; typ: string }) {
  const [z, aktion] = useActionState(zugangEinloesen, start)
  return (
    <form action={aktion} className="flex flex-col gap-5">
      <Fehler text={z.fehler} />
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="typ" value={typ} />
      <SendenKnopf>Weiter zum Passwort</SendenKnopf>
    </form>
  )
}

export function PasswortFormular() {
  const [z, aktion] = useActionState(passwortSetzen, start)
  return (
    <form action={aktion} className="flex flex-col gap-5">
      <Fehler text={z.fehler} />
      <Feld id="passwort" label="Neues Passwort" type="password" autoComplete="new-password" minLength={12} hinweis="Mindestens 12 Zeichen. Am besten aus deinem Passwort-Manager." required />
      <Feld id="wiederholung" label="Noch einmal" type="password" autoComplete="new-password" minLength={12} required />
      <SendenKnopf>Passwort speichern</SendenKnopf>
    </form>
  )
}

function CodeFeld() {
  return (
    <Feld
      id="code"
      label="6-stelliger Code aus der App"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9 ]{6,7}"
      maxLength={7}
      className="min-h-12 border-2 border-black bg-white px-3 font-mono text-2xl tracking-[0.3em]"
      required
    />
  )
}

export function ZweiFaktorFormular({ weiter }: { weiter?: '/admin/passwort' }) {
  const [z, aktion] = useActionState(zweiFaktorPruefen, start)
  return (
    <form action={aktion} className="flex flex-col gap-5">
      <Fehler text={z.fehler} />
      {weiter && <input type="hidden" name="weiter" value={weiter} />}
      <CodeFeld />
      <SendenKnopf>Bestätigen</SendenKnopf>
    </form>
  )
}

export function ZweiFaktorEinrichten() {
  const [daten, setDaten] = useState<Awaited<ReturnType<typeof zweiFaktorStarten>> | null>(null)
  const [laeuft, starte] = useTransition()
  const [z, aktion] = useActionState(zweiFaktorPruefen, start)

  if (!daten?.factorId) {
    return (
      <div className="flex flex-col gap-4">
        <Hinweis fehler={daten?.fehler} />
        <Knopf type="button" disabled={laeuft} onClick={() => starte(async () => setDaten(await zweiFaktorStarten()))}>
          {laeuft ? 'Einen Moment …' : 'QR-Code anzeigen'}
        </Knopf>
      </div>
    )
  }
  return (
    <form action={aktion} className="flex flex-col gap-5">
      <ol className="list-decimal space-y-2 pl-5">
        <li>Öffne deine Authenticator-App (z. B. 1Password, Google Authenticator oder Apple Passwörter).</li>
        <li>Scanne diesen QR-Code:</li>
      </ol>
      <Image src={daten.qr!} alt="QR-Code für die Authenticator-App" width={200} height={200} unoptimized className="border-2 border-black bg-white p-2" />
      <p className="text-sm">
        Scannen klappt nicht? Gib diesen Schlüssel von Hand ein: <code className="break-all bg-white px-1">{daten.schluessel}</code>
      </p>
      <Fehler text={z.fehler} />
      <input type="hidden" name="factorId" value={daten.factorId} />
      <CodeFeld />
      <SendenKnopf>Einrichten abschließen</SendenKnopf>
    </form>
  )
}
