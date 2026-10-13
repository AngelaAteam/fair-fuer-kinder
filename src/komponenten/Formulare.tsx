'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { bestaetigen, codeEinreichen, codeVerloren, satzEinreichen, zurueckziehen, type Zustand } from '@/app/aktionen'
import { Fehler, SendenKnopf } from './formular'
import { Feld } from './ui'

const SATZ_MAX = 280
const start: Zustand = {}

export function MitmachenFormular() {
  const [zustand, aktion] = useActionState(codeEinreichen, start)
  return (
    <form key={JSON.stringify(zustand.werte ?? {})} action={aktion} className="flex flex-col gap-5" noValidate>
      <Fehler text={zustand.fehler} />
      <Feld
        id="code"
        label="Einladungscode"
        hinweis="8 Zeichen, steht in deiner Einladung"
        defaultValue={zustand.werte?.code}
        autoComplete="one-time-code"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={9}
        className="min-h-12 border-2 border-black bg-white px-3 font-mono text-2xl uppercase tracking-[0.3em]"
        required
      />
      <Feld id="email" label="E-Mail-Adresse" type="email" autoComplete="email" inputMode="email" defaultValue={zustand.werte?.email} required />
      <SendenKnopf>Weiter</SendenKnopf>
    </form>
  )
}

export function BestaetigenFormular({ token }: { token: string }) {
  const [zustand, aktion] = useActionState(bestaetigen, start)
  return (
    <form action={aktion} className="flex flex-col gap-5">
      <Fehler text={zustand.fehler} />
      <input type="hidden" name="token" value={token} />
      <SendenKnopf>Jetzt bestätigen</SendenKnopf>
    </form>
  )
}

export function SatzFormular({ name, partei }: { name: string; partei: string }) {
  const [zustand, aktion] = useActionState(satzEinreichen, start)
  const [text, setText] = useState(zustand.werte?.satz ?? '')
  const rest = SATZ_MAX - text.length
  return (
    <form action={aktion} className="flex flex-col gap-5">
      <h1 className="font-titel text-4xl uppercase leading-[0.95]">
        <label htmlFor="satz">
          Ich, <span className="bg-gelb px-1">{name}</span>, bin für finanzielle Gerechtigkeit, weil …
        </label>
      </h1>
      <p className="text-sm">Name und Partei ({partei}) stammen aus deinem Einladungscode.</p>
      <Fehler text={zustand.fehler} />
      <div className="flex flex-col gap-1">
        <textarea
          id="satz"
          name="satz"
          rows={5}
          maxLength={SATZ_MAX}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="… meine Mama mit einer Alleinerziehenden groß wurde."
          aria-describedby="satz-zaehler"
          className="border-2 border-black bg-white p-3 text-lg"
        />
        <p id="satz-zaehler" className="self-end text-sm" aria-live={rest <= 20 ? 'polite' : 'off'}>
          noch {rest} von {SATZ_MAX} Zeichen
        </p>
      </div>
      <label className="flex items-start gap-3 text-base">
        <input type="checkbox" name="einwilligung" value="ja" required className="mt-1 size-6 shrink-0 accent-black" />
        <span>
          Ich bin einverstanden, dass mein Name, meine Partei und mein Satz auf dieser Seite veröffentlicht werden. Ich kann das
          jederzeit über den Link in der Bestätigungs-Mail zurückziehen. Mehr dazu in der{' '}
          <Link href="/datenschutz" className="underline underline-offset-4">Datenschutzerklärung</Link>.
        </span>
      </label>
      <SendenKnopf>Absenden</SendenKnopf>
    </form>
  )
}

export function ZurueckziehenFormular({ token }: { token: string }) {
  const [zustand, aktion] = useActionState(zurueckziehen, start)
  return (
    <form action={aktion} className="flex flex-col gap-5">
      <Fehler text={zustand.fehler} />
      <input type="hidden" name="token" value={token} />
      <SendenKnopf>Eintrag zurückziehen</SendenKnopf>
    </form>
  )
}

export function CodeVerlorenFormular() {
  const [zustand, aktion] = useActionState(codeVerloren, start)
  return (
    <form key={JSON.stringify(zustand.werte ?? {})} action={aktion} className="flex flex-col gap-5" noValidate>
      <Fehler text={zustand.fehler} />
      <Feld id="name" label="Vor- und Nachname" autoComplete="name" defaultValue={zustand.werte?.name} required />
      <Feld id="partei" label="Partei / Fraktion" defaultValue={zustand.werte?.partei} required />
      <Feld
        id="email"
        label="E-Mail-Adresse"
        type="email"
        autoComplete="email"
        defaultValue={zustand.werte?.email}
        hinweis="Am besten deine offizielle Bundestags-Adresse, dann geht die Prüfung schneller."
        required
      />
      <SendenKnopf>Anfrage senden</SendenKnopf>
    </form>
  )
}
