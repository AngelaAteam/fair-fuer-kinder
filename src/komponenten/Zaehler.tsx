import Link from 'next/link'
import { connection } from 'next/server'
import { istVeroeffentlicht, ladeEinstellungen, ladeZaehler } from '@/lib/inhalte'

const zahl = (n: number) => n.toLocaleString('de-DE')

// Zeigt, wie viele (freigegebene) Unterstützerinnen und Unterstützer es gibt — aufgeteilt nach Partei, ohne Namen.
// Solange noch niemand freigegeben ist, erscheint nichts.
export async function Zaehler() {
  await connection() // Hinweis hängt vom heutigen Datum ab
  const [{ gesamt, parteien }, { ergebnisDatum }] = await Promise.all([ladeZaehler(), ladeEinstellungen()])
  if (gesamt === 0) return null
  const anzahlParteien = parteien.filter((p) => p.partei !== 'parteilos').length
  return (
    <section aria-labelledby="zaehler-titel" className="flex flex-col gap-3 border-2 border-black bg-white p-4">
      <h2 id="zaehler-titel" className="font-titel text-3xl uppercase leading-tight">
        <span className="block text-6xl">{zahl(gesamt)}</span>
        {gesamt === 1 ? 'Unterstützerin oder Unterstützer' : 'Unterstützerinnen und Unterstützer'}
        {anzahlParteien > 1 && ` aus ${anzahlParteien} Parteien`}
      </h2>
      <ul className="flex flex-wrap gap-2" aria-label="Aufteilung nach Partei">
        {parteien.map((p) => (
          <li key={p.partei} className="border-2 border-black bg-gruen px-3 py-1 text-base font-semibold">
            {p.partei}: {zahl(p.anzahl)}
          </li>
        ))}
      </ul>
      {istVeroeffentlicht(ergebnisDatum) ? (
        <Link href="/stimmen" className="self-start text-base font-semibold underline underline-offset-4">Alle Namen ansehen</Link>
      ) : (
        <p className="text-sm">Die Namen veröffentlichen wir gemeinsam zu einem späteren Zeitpunkt.</p>
      )}
    </section>
  )
}
