import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { Teilen } from '@/komponenten/Teilen'
import { RohbauHinweis, Seite, Titel } from '@/komponenten/ui'
import { datumLang, istVeroeffentlicht, ladeEinstellungen, ladeFreigegebeneStimmen } from '@/lib/inhalte'

export const metadata: Metadata = { title: 'Alle Stimmen' }

// Screen 5: öffentliche Liste, sichtbar ab dem Ergebnis-Datum
export default function Stimmen() {
  return (
    <Seite>
      <Titel>Sie sind für finanzielle Gerechtigkeit</Titel>
      <Suspense fallback={<p>Lädt …</p>}>
        <Liste />
      </Suspense>
    </Seite>
  )
}

async function Liste() {
  await connection() // hängt vom heutigen Datum ab, also bei jedem Aufruf neu
  const { ergebnisDatum } = await ladeEinstellungen()
  const offen = istVeroeffentlicht(ergebnisDatum)
  const vorschau = !offen && process.env.NODE_ENV === 'development'

  if (!offen && !vorschau) {
    return (
      <p className="text-lg">
        {ergebnisDatum ? `Die Stimmen werden am ${datumLang(ergebnisDatum)} veröffentlicht.` : 'Die Stimmen werden bald veröffentlicht.'}
      </p>
    )
  }

  const stimmen = await ladeFreigegebeneStimmen()
  return (
    <>
      {vorschau && <RohbauHinweis>nur lokal beim Entwickeln sichtbar. Öffentlich erst ab {datumLang(ergebnisDatum)}.</RohbauHinweis>}
      <p className="text-lg">
        {stimmen.length === 0
          ? 'Hier erscheinen bald die ersten Stimmen.'
          : stimmen.length === 1
            ? 'Eine Abgeordnete oder ein Abgeordneter unterstützt Alleinerziehende-Familien.'
            : `${stimmen.length} Abgeordnete unterstützen Alleinerziehende-Familien.`}
      </p>
      <Teilen titel="Fair für Kinder" text="Abgeordnete machen sich stark für finanzielle Gerechtigkeit für Alleinerziehende-Familien." />
      <ul className="flex flex-col gap-4">
        {stimmen.map((s) => (
          <li key={s.id} className="border-2 border-black p-4">
            {s.satz && (
              <blockquote className="mb-3 text-lg leading-snug">
                <p>„Ich bin für finanzielle Gerechtigkeit, weil {s.satz}“</p>
              </blockquote>
            )}
            <p className="font-titel text-2xl uppercase leading-none">{s.name}</p>
            <p className="text-sm">{s.partei}</p>
          </li>
        ))}
      </ul>
    </>
  )
}
