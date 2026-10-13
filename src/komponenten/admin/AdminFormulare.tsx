'use client'

import { useRouter } from 'next/navigation'
import { useActionState, useState, useTransition } from 'react'
import { codeNachschlagen, csvImportieren, csvPruefen, einstellungenSpeichern, personHinzufuegen, type Meldung } from '@/app/admin/aktionen'
import { SendenKnopf } from '../formular'
import { Feld, Hinweis, kleinKnopfHaupt } from '../ui'

const leer: Meldung = {}

export function CodeNachschlagen() {
  const [m, aktion] = useActionState(codeNachschlagen, leer)
  return (
    <form action={aktion} className="flex max-w-md flex-col gap-3">
      <Feld id="code" label="Code" autoCapitalize="characters" spellCheck={false} maxLength={9} className="min-h-12 border-2 border-black bg-white px-3 font-mono text-xl uppercase tracking-[0.2em]" required />
      <Hinweis ok={m.ok} fehler={m.fehler} />
      <SendenKnopf>Nachschlagen</SendenKnopf>
    </form>
  )
}

type Vorschau = Awaited<ReturnType<typeof csvPruefen>>

export function CsvImport() {
  const [inhalt, setInhalt] = useState('')
  const [vorschau, setVorschau] = useState<Vorschau | null>(null)
  const [meldung, setMeldung] = useState<Meldung>({})
  const [laeuft, starte] = useTransition()
  const router = useRouter()

  async function dateiGewaehlt(datei: File | undefined) {
    setVorschau(null)
    setMeldung({})
    if (!datei) return
    if (datei.size > 200_000) return setMeldung({ fehler: 'Datei zu groß (max. 200 KB).' })
    const text = await datei.text()
    setInhalt(text)
    starte(async () => setVorschau(await csvPruefen(text)))
  }

  const neu = vorschau ? vorschau.zeilen.filter((z) => !z.email || !vorschau.schonDa.includes(z.email)) : []
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 font-semibold">
        CSV-Datei wählen
        <input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => dateiGewaehlt(e.target.files?.[0])} className="border-2 border-black p-2 font-normal" />
      </label>
      {laeuft && <p>Prüfe Datei …</p>}
      <Hinweis ok={meldung.ok} fehler={meldung.fehler} />
      {vorschau && (
        <div className="flex flex-col gap-4">
          <p className="font-semibold">
            {neu.length} neue Personen erkannt{vorschau.schonDa.length ? `, ${vorschau.schonDa.length} schon vorhanden (werden übersprungen)` : ''}
            {vorschau.fehler.length ? `, ${vorschau.fehler.length} Zeilen mit Fehlern` : ''}.
          </p>
          {vorschau.fehler.length > 0 && (
            <ul className="border-2 border-black bg-gelb p-3 text-sm">
              {vorschau.fehler.map((f) => (
                <li key={f.zeile}>Zeile {f.zeile}: {f.grund}</li>
              ))}
            </ul>
          )}
          <div className="max-h-96 overflow-auto border-2 border-black">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white">
                <tr><th className="p-2">Name</th><th className="p-2">Partei</th><th className="p-2">E-Mail</th><th className="p-2">Wahlkreis</th></tr>
              </thead>
              <tbody>
                {neu.slice(0, 1000).map((z, i) => (
                  <tr key={i} className="border-t border-black/20">
                    <td className="p-2">{z.name}</td><td className="p-2">{z.partei}</td>
                    <td className="p-2">{z.email ?? <em>keine (Brief)</em>}</td><td className="p-2">{z.wahlkreis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {neu.length > 0 && (
            <button
              type="button"
              className={kleinKnopfHaupt}
              disabled={laeuft}
              onClick={() =>
                starte(async () => {
                  const m = await csvImportieren(inhalt)
                  setMeldung(m)
                  if (m.ok) {
                    setVorschau(null)
                    router.refresh()
                  }
                })
              }
            >
              {neu.length} Personen importieren
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function PersonFormular() {
  const [m, aktion] = useActionState(personHinzufuegen, leer)
  return (
    <form key={m.ok} action={aktion} className="grid max-w-2xl gap-4 sm:grid-cols-2">
      <Feld id="name" label="Name" required />
      <Feld id="partei" label="Partei" required />
      <Feld id="email" label="E-Mail (optional)" type="email" />
      <Feld id="wahlkreis" label="Wahlkreis (optional)" />
      <div className="sm:col-span-2 flex flex-col gap-3">
        <Hinweis ok={m.ok} fehler={m.fehler} />
        <SendenKnopf>Hinzufügen</SendenKnopf>
      </div>
    </form>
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
