'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { anfrageAblehnen, anfrageZuordnen, type Meldung } from '@/app/admin/aktionen'
import { Hinweis, kleinKnopf, kleinKnopfHaupt } from '../ui'

type Anfrage = { id: string; name: string; partei: string; email: string; erstellt_am: string }
type Person = { id: string; name: string; partei: string; email: string | null }

/** Schlägt passende Personen vor: gleicher Nachname oder gleiche E-Mail */
function vorschlaege(a: Anfrage, personen: Person[]): Person[] {
  const nachname = a.name.trim().split(/\s+/).pop()?.toLowerCase() ?? ''
  return personen.filter((p) => p.email?.toLowerCase() === a.email.toLowerCase() || (nachname.length > 2 && p.name.toLowerCase().includes(nachname)))
}

export function Anfragen({ anfragen, personen }: { anfragen: Anfrage[]; personen: Person[] }) {
  const [meldung, setMeldung] = useState<Meldung>({})
  const [auswahl, setAuswahl] = useState<Record<string, string>>({})
  const [laeuft, starte] = useTransition()
  const router = useRouter()
  const ausfuehren = (f: () => Promise<Meldung>) =>
    starte(async () => {
      setMeldung(await f())
      router.refresh()
    })

  return (
    <div className="flex flex-col gap-4">
      <Hinweis ok={meldung.ok} fehler={meldung.fehler} />
      {anfragen.length === 0 && <p>Keine offenen Anfragen.</p>}
      <ul className="flex flex-col gap-3">
        {anfragen.map((a) => {
          const passend = vorschlaege(a, personen)
          const gewaehlt = auswahl[a.id] ?? passend[0]?.id ?? ''
          const person = personen.find((p) => p.id === gewaehlt)
          const plausibel = a.email.toLowerCase().endsWith('@bundestag.de') || a.email.toLowerCase() === person?.email?.toLowerCase()
          return (
            <li key={a.id} className="flex flex-col gap-3 border-2 border-black p-4">
              <p>
                <strong>{a.name}</strong> · {a.partei} · {a.email}
                <span className="text-sm"> · {new Date(a.erstellt_am).toLocaleString('de-DE')}</span>
              </p>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Gehört zu
                <select value={gewaehlt} onChange={(e) => setAuswahl({ ...auswahl, [a.id]: e.target.value })} className="min-h-10 border-2 border-black px-2 font-normal">
                  <option value="">— Person wählen —</option>
                  {passend.length > 0 && (
                    <optgroup label="Vorschläge">
                      {passend.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.partei}) {p.email ?? ''}</option>)}
                    </optgroup>
                  )}
                  <optgroup label="Alle">
                    {personen.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.partei})</option>)}
                  </optgroup>
                </select>
              </label>
              {gewaehlt && !plausibel && (
                <p className="border-2 border-black bg-gelb p-3 text-sm font-semibold">
                  Vorsicht: {a.email} ist weder die hinterlegte Adresse noch eine @bundestag.de-Adresse. So könnte jemand fremde Codes
                  abgreifen. Bitte vorher im Büro anrufen und nachfragen.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  className={kleinKnopfHaupt}
                  disabled={laeuft || !gewaehlt}
                  onClick={() => {
                    if (!plausibel && !confirm(`Wirklich einen Code von ${person?.name} an ${a.email} schicken? Nur, wenn du das im Büro geprüft hast.`)) return
                    ausfuehren(() => anfrageZuordnen(a.id, gewaehlt, !plausibel))
                  }}
                >
                  Neuen Code an {a.email} senden
                </button>
                <button className={kleinKnopf} disabled={laeuft} onClick={() => confirm('Anfrage ablehnen?') && ausfuehren(() => anfrageAblehnen(a.id))}>Ablehnen</button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
