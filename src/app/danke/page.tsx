import type { Metadata } from 'next'
import { Seite, Titel } from '@/komponenten/ui'
import { datumLang, ladeEinstellungen } from '@/lib/inhalte'

export const metadata: Metadata = { title: 'Danke' }

// Screen 4: Danke. Ohne Ergebnis-Datum fällt der zweite Satz weg.
export default async function Danke() {
  const { ergebnisDatum } = await ladeEinstellungen()
  return (
    <Seite farbe="gruen">
      <Titel>Danke, das ist stark.</Titel>
      {ergebnisDatum && <p className="text-xl">Die Ergebnisse werden am {datumLang(ergebnisDatum)} geteilt.</p>}
      <p>Wir haben Ihnen eine Bestätigung mit Ihrem Satz per E-Mail geschickt.</p>
    </Seite>
  )
}
