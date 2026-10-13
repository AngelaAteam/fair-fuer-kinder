'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { briefExport, codeNeuSenden, codeSperren, einladungenSenden, erinnerungenSenden, unzustellbarSetzen, type Meldung } from '@/app/admin/aktionen'
import type { Person } from '@/lib/admin/typen'
import { Hinweis, kleinKnopf, kleinKnopfHaupt } from '../ui'

const datum = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) : '—')

function stand(p: Person): string {
  if (p.teilnahme_status === 'freigegeben') return 'Öffentlich'
  if (p.teilnahme_status === 'eingereicht') return 'Satz wartet auf Prüfung'
  if (p.teilnahme_status === 'bestaetigt') return 'Eingelöst, schreibt gerade'
  if (p.teilnahme_status === 'abgelehnt') return 'Abgelehnt'
  if (p.teilnahme_status === 'zurueckgezogen') return 'Zurückgezogen'
  if (p.brief_versendet_am && p.code_status === 'aktiv') return 'Brief-Code erzeugt, noch nicht eingelöst'
  if (p.unzustellbar) return 'Mail unzustellbar'
  if (p.code_status === 'aktiv' && p.einladung_versendet_am) return 'Eingeladen, noch nicht eingelöst'
  if (p.code_status === 'widerrufen') return 'Code gesperrt'
  return 'Noch nicht eingeladen'
}

/** Ein Knopf, der eine Server-Aktion ausführt und die Seite danach neu lädt */
function useAktion() {
  const [meldung, setMeldung] = useState<Meldung>({})
  const [laeuft, starte] = useTransition()
  const router = useRouter()
  const ausfuehren = (f: () => Promise<Meldung>) =>
    starte(async () => {
      setMeldung({})
      setMeldung(await f())
      router.refresh()
    })
  return { meldung, laeuft, ausfuehren }
}

export function Versand({ offen, brief }: { offen: number; brief: number }) {
  const { meldung, laeuft, ausfuehren } = useAktion()
  const [anzahl, setAnzahl] = useState(25)
  const [tage, setTage] = useState(7)
  const [exportLaeuft, starteExport] = useTransition()
  const [exportMeldung, setExportMeldung] = useState<Meldung>({})

  function herunterladen() {
    if (!confirm(`Für ${brief} Personen werden neue Codes erzeugt (ihre bisherigen Codes werden gesperrt). Die Datei enthält die Codes im Klartext — bitte nach dem Druck löschen. Fortfahren?`)) return
    starteExport(async () => {
      const r = await briefExport()
      if (!r.csv) return setExportMeldung({ fehler: r.fehler })
      const url = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv;charset=utf-8' }))
      const a = Object.assign(document.createElement('a'), { href: url, download: `briefe-${new Date().toISOString().slice(0, 10)}.csv` })
      a.click()
      URL.revokeObjectURL(url)
      setExportMeldung({ ok: `${r.anzahl} Codes für Briefe erzeugt und heruntergeladen.` })
    })
  }

  return (
    <section className="grid gap-4 md:grid-cols-3">
      <div className="flex flex-col gap-3 border-2 border-black p-4">
        <h2 className="font-titel text-2xl uppercase">1. Einladungen</h2>
        <p className="text-sm"><strong>{offen}</strong> Personen mit E-Mail sind noch nicht eingeladen. Versand in Etappen, mit Pause zwischen den Mails.</p>
        <label className="flex items-center gap-2 text-sm">
          Nächste
          <input type="number" min={1} max={100} value={anzahl} onChange={(e) => setAnzahl(Number(e.target.value))} className="w-20 border-2 border-black px-2 py-1" />
          senden
        </label>
        <button className={kleinKnopfHaupt} disabled={laeuft || offen === 0} onClick={() => ausfuehren(() => einladungenSenden(anzahl))}>
          {laeuft ? 'Sende … (Seite offen lassen)' : `${Math.min(anzahl, offen)} Einladungen senden`}
        </button>
      </div>
      <div className="flex flex-col gap-3 border-2 border-black p-4">
        <h2 className="font-titel text-2xl uppercase">2. Erinnerung</h2>
        <p className="text-sm">An alle, die vor mehr als X Tagen eingeladen wurden und noch nicht eingelöst haben. Jede Person wird höchstens einmal erinnert und bekommt einen neuen Code.</p>
        <label className="flex items-center gap-2 text-sm">
          Eingeladen vor mehr als
          <input type="number" min={1} max={60} value={tage} onChange={(e) => setTage(Number(e.target.value))} className="w-16 border-2 border-black px-2 py-1" />
          Tagen
        </label>
        <button className={kleinKnopf} disabled={laeuft} onClick={() => ausfuehren(() => erinnerungenSenden(tage, anzahl))}>
          Bis zu {anzahl} Erinnerungen senden
        </button>
      </div>
      <div className="flex flex-col gap-3 border-2 border-black p-4">
        <h2 className="font-titel text-2xl uppercase">3. Briefe</h2>
        <p className="text-sm"><strong>{brief}</strong> Personen ohne E-Mail oder mit unzustellbarer Mail, die noch keinen Brief-Code haben. Erzeugt eine Tabelle für einen Serienbrief (Word „Seriendruck“). Wer schon einen Brief-Code hat, kommt nicht noch einmal rein.</p>
        <button className={kleinKnopf} disabled={exportLaeuft || brief === 0} onClick={herunterladen}>
          {exportLaeuft ? 'Erzeuge …' : 'Brief-Tabelle herunterladen'}
        </button>
        <Hinweis ok={exportMeldung.ok} fehler={exportMeldung.fehler} />
      </div>
      <div className="md:col-span-3">
        <Hinweis ok={meldung.ok} fehler={meldung.fehler} />
      </div>
    </section>
  )
}

export function PersonenListe({ personen }: { personen: Person[] }) {
  const [suche, setSuche] = useState('')
  const [filter, setFilter] = useState('alle')
  const { meldung, laeuft, ausfuehren } = useAktion()

  const sichtbar = useMemo(() => {
    const s = suche.trim().toLowerCase()
    return personen.filter(
      (p) => (!s || `${p.name} ${p.partei} ${p.email ?? ''}`.toLowerCase().includes(s)) && (filter === 'alle' || stand(p) === filter),
    )
  }, [personen, suche, filter])
  const staende = [...new Set(personen.map(stand))]

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Suchen
          <input type="search" value={suche} onChange={(e) => setSuche(e.target.value)} placeholder="Name, Partei, E-Mail" className="min-h-10 border-2 border-black px-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Stand
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="min-h-10 border-2 border-black px-2 font-normal">
            <option value="alle">Alle ({personen.length})</option>
            {staende.map((s) => (
              <option key={s} value={s}>{s} ({personen.filter((p) => stand(p) === s).length})</option>
            ))}
          </select>
        </label>
      </div>
      <Hinweis ok={meldung.ok} fehler={meldung.fehler} />
      {personen.length === 0 && <p>Noch niemand in der Liste. Starte mit „Liste importieren“.</p>}
      <ul className="flex flex-col divide-y-2 divide-black border-2 border-black">
        {sichtbar.map((p) => {
          const teilgenommen = ['bestaetigt', 'eingereicht', 'freigegeben'].includes(p.teilnahme_status ?? '')
          return (
            <li key={p.id} className="flex flex-col gap-2 p-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-semibold">{p.name} <span className="font-normal">· {p.partei}</span></p>
                <p className="text-sm">{p.email ?? <em>keine E-Mail</em>}</p>
                <p className="text-sm">
                  <strong>{stand(p)}</strong>
                  {p.code_hinweis && p.code_status !== 'widerrufen' && <> · Code beginnt mit <code className="bg-gelb px-1">{p.code_hinweis}</code></>}
                  {' '}· eingeladen {datum(p.einladung_versendet_am)} · erinnert {datum(p.erinnerung_versendet_am)}
                </p>
              </div>
              {!teilgenommen && (
                <div className="flex flex-wrap gap-2">
                  {p.email && (
                    <button className={kleinKnopf} disabled={laeuft} onClick={() => ausfuehren(() => codeNeuSenden(p.id))}>
                      {p.code_status ? 'Neuen Code senden' : 'Einladung senden'}
                    </button>
                  )}
                  {p.code_status === 'aktiv' && (
                    <button className={kleinKnopf} disabled={laeuft} onClick={() => confirm(`Code von ${p.name} sperren?`) && ausfuehren(() => codeSperren(p.id))}>
                      Code sperren
                    </button>
                  )}
                  {p.email && (
                    <button className={kleinKnopf} disabled={laeuft} onClick={() => ausfuehren(() => unzustellbarSetzen(p.id, !p.unzustellbar))}>
                      {p.unzustellbar ? 'Mail doch zustellbar' : 'Mail kam zurück'}
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
