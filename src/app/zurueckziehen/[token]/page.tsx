import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ZurueckziehenFormular } from '@/komponenten/Formulare'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Eintrag zurückziehen', referrer: 'same-origin' }

// Link aus der Eingangs-Mail. Auch hier erst per Knopfdruck (Spamfilter öffnen Links automatisch).
export default function Zurueckziehen({ params }: PageProps<'/zurueckziehen/[token]'>) {
  return (
    <Seite>
      <Titel>Eintrag zurückziehen</Titel>
      <p className="text-lg">
        Dein Satz wird dann sofort gelöscht und nicht mehr angezeigt. Das lässt sich nicht rückgängig machen.
      </p>
      <Suspense>
        {params.then(({ token }) => (
          <ZurueckziehenFormular token={token} />
        ))}
      </Suspense>
    </Seite>
  )
}
