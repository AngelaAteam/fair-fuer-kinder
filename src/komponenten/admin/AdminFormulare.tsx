'use client'

import { useRouter } from 'next/navigation'
import { useActionState, useState, useTransition } from 'react'
import { einstellungenSpeichern, listenAbgleichen, type Meldung } from '@/app/admin/aktionen'
import { SendenKnopf } from '../formular'
import { Hinweis, kleinKnopfHaupt } from '../ui'

const leer: Meldung = {}

/** Knopf „Jetzt aus dem Google Sheet laden“ */
export function ListenAbgleich() {
  const [meldung, setMeldung] = useState<Meldung>({})
  const [laeuft, starte] = useTransition()
  const router = useRouter()
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        className={kleinKnopfHaupt}
        disabled={laeuft}
        onClick={() =>
          starte(async () => {
            setMeldung(await listenAbgleichen())
            router.refresh()
          })
        }
      >
        {laeuft ? 'Lade …' : 'Jetzt aus dem Google Sheet laden'}
      </button>
      <Hinweis ok={meldung.ok} fehler={meldung.fehler} />
    </div>
  )
}

export function EinstellungenFormular({ petitionstext, ergebnisDatum }: { petitionstext: string; ergebnisDatum: string }) {
  const [m, aktion] = useActionState(einstellungenSpeichern, leer)
  return (
    <form action={aktion} className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <label htmlFor="petitionstext" className="font-semibold">Petitionstext (Startseite)</label>
        <textarea id="petitionstext" name="petitionstext" rows={10} maxLength={5000} defaultValue={petitionstext} aria-describedby="petitionstext-hinweis" className="border-2 border-black p-3" />
        <p id="petitionstext-hinweis" className="text-sm">Leer lassen = auf der Startseite steht „Hier steht bald der Petitionstext.“ Leerzeilen trennen Absätze.</p>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="ergebnis_datum" className="font-semibold">Datum der Ergebnis-Veröffentlichung</label>
        <input id="ergebnis_datum" name="ergebnis_datum" type="date" defaultValue={ergebnisDatum} aria-describedby="datum-hinweis" className="min-h-12 max-w-xs border-2 border-black px-3" />
        <p id="datum-hinweis" className="text-sm">
          Ab diesem Tag ist die öffentliche Liste sichtbar, und die Danke-Seite nennt das Datum. Leer lassen = Satz auf der Danke-Seite fällt weg, Liste bleibt verborgen.
        </p>
      </div>
      <Hinweis ok={m.ok} fehler={m.fehler} />
      <SendenKnopf>Speichern</SendenKnopf>
    </form>
  )
}
