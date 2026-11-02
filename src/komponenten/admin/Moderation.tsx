'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { eintragBearbeiten, eintragEntscheiden, type Meldung } from '@/app/admin/aktionen'
import { Hinweis, kleinKnopf, kleinKnopfHaupt } from '../ui'

export type Eintrag = {
  id: string; status: string; satz: string | null; eingereicht_am: string | null; name: string; partei: string
  email: string | null; adresscheck: 'passt' | 'buero' | 'anders' | null
}

const AMPEL = {
  passt: { text: 'Adresse passt zum Namen', farbe: 'bg-gruen' },
  buero: { text: 'Büro-Adresse (Mitarbeitende) — kurz prüfen', farbe: 'bg-gelb' },
  anders: { text: 'Adresse passt NICHT zum Namen — bitte im Büro nachfragen', farbe: 'bg-magenta' },
} as const

const REITER = [
  ['eingereicht', 'Wartet'],
  ['freigegeben', 'Freigegeben'],
  ['abgelehnt', 'Abgelehnt'],
  ['zurueckgezogen', 'Zurückgezogen'],
] as const

export function Moderation({ eintraege }: { eintraege: Eintrag[] }) {
  const [reiter, setReiter] = useState<string>('eingereicht')
  const [meldung, setMeldung] = useState<Meldung>({})
  const [bearbeite, setBearbeite] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [laeuft, starte] = useTransition()
  const router = useRouter()
  const ausfuehren = (f: () => Promise<Meldung>) =>
    starte(async () => {
      const m = await f()
      setMeldung(m)
      if (m.ok) setBearbeite(null)
      router.refresh()
    })
  const liste = eintraege.filter((e) => e.status === reiter)

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" className="flex flex-wrap gap-2">
        {REITER.map(([wert, titel]) => (
          <button key={wert} role="tab" aria-selected={reiter === wert} onClick={() => setReiter(wert)} className={reiter === wert ? kleinKnopfHaupt : kleinKnopf}>
            {titel} ({eintraege.filter((e) => e.status === wert).length})
          </button>
        ))}
      </div>
      <Hinweis ok={meldung.ok} fehler={meldung.fehler} />
      {liste.length === 0 && <p>Keine Einträge.</p>}
      <ul className="flex flex-col gap-3">
        {liste.map((e) => (
          <li key={e.id} className="flex flex-col gap-3 border-2 border-black p-4">
            <p className="font-semibold">{e.name} · {e.partei}</p>
            {e.email && (
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span>{e.email}</span>
                {e.adresscheck && <span className={`border border-black px-2 py-0.5 font-semibold ${AMPEL[e.adresscheck].farbe}`}>{AMPEL[e.adresscheck].text}</span>}
              </p>
            )}
            {bearbeite === e.id ? (
              <>
                <label htmlFor={`satz-${e.id}`} className="text-sm">„Ich bin für finanzielle Gerechtigkeit, weil …“</label>
                <textarea id={`satz-${e.id}`} value={text} maxLength={280} rows={3} onChange={(ev) => setText(ev.target.value)} className="border-2 border-black p-2" />
                <div className="flex gap-2">
                  <button className={kleinKnopfHaupt} disabled={laeuft} onClick={() => ausfuehren(() => eintragBearbeiten(e.id, text))}>Speichern</button>
                  <button className={kleinKnopf} onClick={() => setBearbeite(null)}>Abbrechen</button>
                </div>
              </>
            ) : (
              <p className="text-lg">„… weil {e.satz ?? <em>(gelöscht)</em>}“</p>
            )}
            {e.status !== 'zurueckgezogen' && bearbeite !== e.id && (
              <div className="flex flex-wrap gap-2">
                {e.status !== 'freigegeben' && (
                  <button className={kleinKnopfHaupt} disabled={laeuft} onClick={() => ausfuehren(() => eintragEntscheiden(e.id, 'freigegeben'))}>Freigeben</button>
                )}
                {e.status !== 'abgelehnt' && (
                  <button className={kleinKnopf} disabled={laeuft} onClick={() => confirm('Eintrag ablehnen? Er wird dann nicht veröffentlicht.') && ausfuehren(() => eintragEntscheiden(e.id, 'abgelehnt'))}>
                    {e.status === 'freigegeben' ? 'Wieder offline nehmen' : 'Ablehnen'}
                  </button>
                )}
                {e.status === 'abgelehnt' && (
                  <button className={kleinKnopf} disabled={laeuft} onClick={() => ausfuehren(() => eintragEntscheiden(e.id, 'eingereicht'))}>Zurück in „Wartet“</button>
                )}
                <button className={kleinKnopf} onClick={() => { setBearbeite(e.id); setText(e.satz ?? '') }}>Tippfehler korrigieren</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
