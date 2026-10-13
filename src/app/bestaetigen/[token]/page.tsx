import type { Metadata } from 'next'
import { Suspense } from 'react'
import { BestaetigenFormular } from '@/komponenten/Formulare'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Teilnahme bestätigen', referrer: 'same-origin' }

/**
 * Link aus der Bestätigungs-Mail. Bestätigt wird erst per Knopfdruck:
 * Spamfilter (auch der des Bundestags) öffnen Links in Mails automatisch —
 * ein bloßes Öffnen darf den Code deshalb nicht einlösen.
 */
export default function Bestaetigen({ params }: PageProps<'/bestaetigen/[token]'>) {
  return (
    <Seite>
      <Titel>Fast geschafft</Titel>
      <p className="text-lg">Bitte bestätigen Sie mit einem Klick, dass Sie mitmachen möchten. Danach schreiben Sie Ihren Satz.</p>
      <Suspense>
        {params.then(({ token }) => (
          <BestaetigenFormular token={token} />
        ))}
      </Suspense>
    </Seite>
  )
}
