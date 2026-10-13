import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SatzFormular } from '@/komponenten/Formulare'
import { Seite, Titel } from '@/komponenten/ui'
import { ladeSitzung } from '@/lib/sitzung'

export const metadata: Metadata = { title: 'Ihr Satz' }

// Screen 3: Satz vervollständigen. Nur mit gültiger Sitzung aus dem Bestätigungslink.
export default function Satz() {
  return (
    <Seite>
      <Suspense fallback={<p>Lädt …</p>}>
        <Inhalt />
      </Suspense>
    </Seite>
  )
}

async function Inhalt() {
  const person = await ladeSitzung()
  if (!person) {
    return (
      <>
        <Titel>Bitte erst bestätigen</Titel>
        <p className="text-lg">
          Öffnen Sie den Link aus Ihrer Bestätigungs-Mail. Er ist 48 Stunden gültig und bringt Sie direkt hierher.
        </p>
      </>
    )
  }
  return <SatzFormular name={person.name} partei={person.partei} />
}
