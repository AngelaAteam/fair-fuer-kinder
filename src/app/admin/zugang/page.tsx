import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ZugangEinloesenFormular } from '@/komponenten/admin/ZugangFormulare'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Zugang', referrer: 'same-origin' }

// Link aus der Zugangs-Mail. Erst per Knopfdruck einlösen (Spamfilter öffnen Links automatisch).
export default function Zugang({ searchParams }: PageProps<'/admin/zugang'>) {
  return (
    <Seite>
      <Titel>Willkommen</Titel>
      <p>Im nächsten Schritt legst du dein Passwort fest und richtest danach die Zwei-Faktor-Anmeldung ein.</p>
      <Suspense>
        {searchParams.then((p) => (
          <ZugangEinloesenFormular token={String(p.token ?? '')} typ={String(p.typ ?? '')} />
        ))}
      </Suspense>
    </Seite>
  )
}
