'use client'

import { useRouter } from 'next/navigation'
import { useActionState, useState, useTransition } from 'react'
import { einstellungenSpeichern, freigabenUebernehmen, sheetNachtragen, type Meldung } from '@/app/admin/aktionen'
import { SendenKnopf } from '../formular'
import { Hinweis, kleinKnopf, kleinKnopfHaupt } from '../ui'

const leer: Meldung = {}

/** Ein Knopf, der eine Admin-Aktion ausführt, das Ergebnis zeigt und die Seite neu lädt */
function AktionsKnopf({ aktion, text, haupt = false }: { aktion: () => Promise<Meldung>; text: string; haupt?: boolean }) {
  const [meldung, setMeldung] = useState<Meldung>({})
  const [laeuft, starte] = useTransition()
  const router = useRouter()
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className={haupt ? kleinKnopfHaupt : kleinKnopf}
        disabled={laeuft}
        onClick={() =>
          starte(async () => {
            setMeldung(await aktion())
            router.refresh()
          })
        }
      >
        {laeuft ? 'Einen Moment …' : text}
      </button>
      <Hinweis ok={meldung.ok} fehler={meldung.fehler} />
    </div>
  )
}

export const FreigabenKnopf = () => <AktionsKnopf aktion={freigabenUebernehmen} text="Freigaben aus dem Google Sheet übernehmen" haupt />
export const NachtragenKnopf = () => <AktionsKnopf aktion={sheetNachtragen} text="Verbindung prüfen und fehlende Einträge nachtragen" />

/** Einladungstext zum Kopieren */
export function EinladungKopieren({ betreff, text }: { betreff: string; text: string }) {
  const [kopiert, setKopiert] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <p><strong>Betreff:</strong> {betreff}</p>
      <textarea readOnly value={text} rows={16} aria-label="Einladungstext" className="border-2 border-black p-3 text-sm" />
      <button
        type="button"
        className={kleinKnopf}
        onClick={async () => {
          await navigator.clipboard.writeText(`${betreff}\n\n${text}`)
          setKopiert(true)
        }}
      >
        {kopiert ? 'Kopiert ✓' : 'Text kopieren'}
      </button>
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
