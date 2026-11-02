'use client'

import Link from 'next/link'
import { useActionState, useMemo, useState } from 'react'
import { bestaetigen, mitmachen, satzEinreichen, zurueckziehen, type Zustand } from '@/app/aktionen'
import { Fehler, SendenKnopf } from './formular'
import { Turnstile } from './Turnstile'
import { Feld } from './ui'

const SATZ_MAX = 280
const start: Zustand = {}

type Person = { id: string; name: string; partei: string }

/** Für die Suche: Groß/klein, Akzente und ß egal („ahmetovic“ findet „Ahmetović“) */
const vereinfachen = (t: string) => t.toLowerCase().replace(/ß/g, 'ss').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')

function NamensSuche({ personen, person, suche }: { personen: Person[]; person?: string; suche?: string }) {
  const [text, setText] = useState(suche ?? '')
  const [gewaehlt, setGewaehlt] = useState(person ?? '')
  const auswahl = personen.find((p) => p.id === gewaehlt)
  const treffer = useMemo(() => {
    const teile = vereinfachen(text.trim()).split(/\s+/).filter(Boolean)
    if (teile.join('').length < 2) return []
    return personen.filter((p) => teile.every((t) => vereinfachen(p.name).includes(t))).slice(0, 8)
  }, [text, personen])

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-semibold">Ihr Name</legend>
      <input type="hidden" name="person" value={gewaehlt} />
      <input type="hidden" name="suche" value={text} />
      {auswahl ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-black bg-gelb p-3">
          <span className="text-lg">
            <strong>{auswahl.name}</strong> ({auswahl.partei})
          </span>
          <button type="button" className="underline underline-offset-4" onClick={() => setGewaehlt('')}>
            Anderen Namen wählen
          </button>
        </div>
      ) : (
        <>
          <label htmlFor="namenssuche" className="text-sm">Namen suchen (mindestens 2 Buchstaben, z. B. Ihr Nachname)</label>
          <input
            id="namenssuche"
            type="search"
            autoComplete="off"
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-describedby="treffer-anzahl"
            className="min-h-12 border-2 border-black bg-white px-3 text-lg"
          />
          <p id="treffer-anzahl" role="status" className="text-sm">
            {text.trim().length >= 2 && (treffer.length ? `${treffer.length === 8 ? 'Die ersten 8' : treffer.length} Treffer — bitte auswählen:` : 'Kein Treffer. Bitte anders schreiben.')}
          </p>
          {treffer.length > 0 && (
            <ul className="flex flex-col divide-y divide-black border-2 border-black">
              {treffer.map((p) => (
                <li key={p.id}>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-gruen">
                    <input type="radio" name="person_liste" value={p.id} onChange={() => setGewaehlt(p.id)} className="size-5 accent-black" />
                    <span>
                      {p.name} <span className="text-sm">({p.partei})</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <p className="text-sm">Sie sind im Büro einer oder eines Abgeordneten? Dann wählen Sie bitte deren oder dessen Namen.</p>
    </fieldset>
  )
}

export function MitmachenFormular({ siteKey, personen, domains }: { siteKey: string; personen: Person[]; domains: string[] }) {
  const [zustand, aktion] = useActionState(mitmachen, start)
  const adressen = domains.map((d) => '@' + d).join(' oder ')
  return (
    <form key={JSON.stringify(zustand.werte ?? {})} action={aktion} className="flex flex-col gap-5" noValidate>
      <Fehler text={zustand.fehler} />
      <NamensSuche personen={personen} person={zustand.werte?.person} suche={zustand.werte?.suche} />
      <Feld
        id="email"
        label="Ihre E-Mail-Adresse"
        type="email"
        autoComplete="email"
        inputMode="email"
        defaultValue={zustand.werte?.email}
        hinweis={`Nur Adressen mit ${adressen}. Wir schicken einen Link zur Bestätigung dorthin.`}
        required
      />
      <Turnstile siteKey={siteKey} neu={zustand} />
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
      <p className="text-sm">Name und Partei ({partei}) stammen aus der Abgeordneten-Liste.</p>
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
