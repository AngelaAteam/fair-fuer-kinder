'use client'

import Link from 'next/link'
import { BUERO_HINWEIS, EINWILLIGUNG_TEXT } from '@/lib/einwilligung'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useRef, useState } from 'react'
import { registrieren, zitatTeilen, type Zustand } from '@/app/aktionen'
import { Fehler, SendenKnopf } from './formular'
import { Turnstile } from './Turnstile'
import { Feld } from './ui'

const SATZ_MAX = 280
const start: Zustand = {}

/** Schritt 2 (freiwillig): Dialog nach der Registrierung */
function ZitatDialog({ name }: { name: string }) {
  const [zustand, aktion] = useActionState(zitatTeilen, start)
  const [satz, setSatz] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  // Erst schließen, dann weiter: Next hält die alte Seite versteckt am Leben. Ein offener
  // modaler Dialog würde sonst die Danke-Seite blockieren (kein Klick, Textcursor überall).
  const erledigt = useRef(false) // nach „weiter“ nicht wieder öffnen (z. B. bei „Zurück“ im Browser)
  const weiter = () => {
    erledigt.current = true
    dialog.current?.close()
    router.push('/danke')
  }

  useEffect(() => {
    const d = dialog.current
    if (d && !d.open && !erledigt.current) d.showModal()
    return () => d?.close() // auch beim Verstecken der Seite
  }, [])
  useEffect(() => {
    if (zustand.fertig) {
      erledigt.current = true
      dialog.current?.close()
      router.push('/danke')
    }
  }, [zustand.fertig, router])

  const rest = SATZ_MAX - satz.length
  return (
    <dialog
      ref={dialog}
      aria-labelledby="zitat-titel"
      onCancel={(e) => {
        e.preventDefault() // Escape = „Nein, danke“
        weiter()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-xl border-4 border-black bg-white p-0 backdrop:bg-black/60"
    >
      <form action={aktion} className="flex flex-col gap-4 p-5">
        <h2 id="zitat-titel" className="font-titel text-4xl uppercase leading-[0.95]">Schön, dass Sie Alleinerziehende unterstützen!</h2>
        <p className="text-lg">Ihre Registrierung ist gespeichert. Möchten Sie zusätzlich ein Zitat teilen? Das ist freiwillig.</p>
        <Fehler text={zustand.fehler} />
        <label htmlFor="satz" className="font-titel text-2xl uppercase leading-tight">
          Ich, <span className="bg-white px-1">{name}</span>, bin für finanzielle Gerechtigkeit, weil …
        </label>
        <textarea
          id="satz"
          name="satz"
          rows={4}
          maxLength={SATZ_MAX}
          value={satz}
          onChange={(e) => setSatz(e.target.value)}
          placeholder="… meine Mama mit einer Alleinerziehenden groß wurde."
          aria-describedby="satz-zaehler"
          className="border-2 border-black bg-white p-3 text-lg"
        />
        <p id="satz-zaehler" className="self-end text-sm" aria-live={rest <= 20 ? 'polite' : 'off'}>
          noch {rest} von {SATZ_MAX} Zeichen
        </p>
        <SendenKnopf>Zitat teilen</SendenKnopf>
        <button type="button" onClick={weiter} className="min-h-12 underline underline-offset-4">
          Nein, danke
        </button>
      </form>
    </dialog>
  )
}

/** Schritt 1: Registrierung */
export function RegistrierenFormular({
  siteKey,
  parteien,
  domains,
}: {
  siteKey: string
  parteien: readonly string[]
  domains: { domain: string; name: string }[]
}) {
  const [zustand, aktion] = useActionState(registrieren, start)
  return (
    <>
      <form key={JSON.stringify(zustand.werte ?? {})} action={aktion} className="flex flex-col gap-5" noValidate>
        <Fehler text={zustand.fehler} />
        <Feld id="name" label="Vor- und Nachname des unterzeichnenden Bundestagsmitglieds oder der Ministerpräsidentin / des Ministerpräsidenten" autoComplete="name" maxLength={200} defaultValue={zustand.werte?.name} required />
        <div className="flex flex-col gap-1">
          <label htmlFor="partei" className="font-semibold">Partei</label>
          <select id="partei" name="partei" required defaultValue={zustand.werte?.partei ?? ''} className="min-h-12 border-2 border-black bg-white px-3 text-lg">
            <option value="" disabled>Bitte wählen</option>
            {parteien.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Feld
            id="email"
            label="Ihre offizielle E-Mail-Adresse"
            type="email"
            autoComplete="email"
            inputMode="email"
            defaultValue={zustand.werte?.email}
            hinweis="Veröffentlicht werden nur Einträge von offiziellen Adressen, z. B. @bundestag.de. Ihr Büro kann das auch für Sie übernehmen."
            required
          />
          {domains.length > 0 && (
            <details className="group border-2 border-black bg-white text-sm">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 font-semibold [&::-webkit-details-marker]:hidden">
                Welche Adressen gelten als offiziell?
                <span aria-hidden className="text-xl leading-none transition-transform group-open:rotate-45">+</span>
              </summary>
              <ul className="flex flex-col gap-1 border-t-2 border-black px-3 py-2">
                {domains.map((d) => (
                  <li key={d.domain}>
                    <span className="font-mono">@{d.domain}</span> · {d.name}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
        <label className="flex items-start gap-3 text-base">
          <input type="checkbox" name="einwilligung" value="ja" required className="mt-1 size-6 shrink-0 accent-black" />
          <span>
            {EINWILLIGUNG_TEXT}{' '}
            Mehr dazu in der <Link href="/datenschutz" className="underline underline-offset-4">Datenschutzerklärung</Link>.
          </span>
        </label>
        <p className="-mt-2 pl-9 text-sm">
          {BUERO_HINWEIS}
        </p>
        <Turnstile siteKey={siteKey} neu={zustand} />
        <SendenKnopf>Unterstützen</SendenKnopf>
      </form>
      {zustand.fertig && zustand.name && <ZitatDialog name={zustand.name} />}
    </>
  )
}
