'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { bestaetigen, eintragen, zurueckziehen, type Zustand } from '@/app/aktionen'
import { Fehler, SendenKnopf } from './formular'
import { Turnstile } from './Turnstile'
import { Feld } from './ui'

const SATZ_MAX = 280
const start: Zustand = {}

export function EintragenFormular({ siteKey, parteien }: { siteKey: string; parteien: readonly string[] }) {
  const [zustand, aktion] = useActionState(eintragen, start)
  const [name, setName] = useState(zustand.werte?.name ?? '')
  const [satz, setSatz] = useState(zustand.werte?.satz ?? '')
  const rest = SATZ_MAX - satz.length
  return (
    <form action={aktion} className="flex flex-col gap-5" noValidate>
      <Fehler text={zustand.fehler} />
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="font-semibold">Vor- und Nachname</label>
        <input
          id="name"
          name="name"
          autoComplete="name"
          maxLength={200}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-h-12 border-2 border-black bg-white px-3 text-lg"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="partei" className="font-semibold">Partei</label>
        <select id="partei" name="partei" required defaultValue={zustand.werte?.partei ?? ''} className="min-h-12 border-2 border-black bg-white px-3 text-lg">
          <option value="" disabled>Bitte wählen</option>
          {parteien.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>
      <Feld
        id="email"
        label="Ihre offizielle E-Mail-Adresse"
        type="email"
        autoComplete="email"
        inputMode="email"
        defaultValue={zustand.werte?.email}
        hinweis="Am besten Ihre Adresse @bundestag.de. Wir schicken einen Link zur Bestätigung dorthin."
        required
      />
      <div className="flex flex-col gap-1">
        <label htmlFor="satz" className="font-titel text-3xl uppercase leading-[0.95]">
          Ich, <span className="bg-gelb px-1">{name.trim() || 'Ihr Name'}</span>, bin für finanzielle Gerechtigkeit, weil …
        </label>
        <textarea
          id="satz"
          name="satz"
          rows={4}
          maxLength={SATZ_MAX}
          required
          value={satz}
          onChange={(e) => setSatz(e.target.value)}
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
      <Turnstile siteKey={siteKey} neu={zustand} />
      <SendenKnopf>Eintragen</SendenKnopf>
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
