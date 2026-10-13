import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ZweiFaktorFormular } from '@/komponenten/admin/ZugangFormulare'
import { Seite, Titel } from '@/komponenten/ui'
import { verlangeAnmeldung } from '@/lib/admin/zugang'

export const metadata: Metadata = { title: 'Zwei-Faktor-Anmeldung' }

export default function ZweiFaktor() {
  return (
    <Seite>
      <Titel>Zweiter Schritt</Titel>
      <p>Öffne deine Authenticator-App und gib den aktuellen Code für „Fair für Kinder“ ein.</p>
      <Suspense fallback={<p>Lädt …</p>}>
        <Inhalt />
      </Suspense>
    </Seite>
  )
}

async function Inhalt() {
  await verlangeAnmeldung()
  return <ZweiFaktorFormular />
}
