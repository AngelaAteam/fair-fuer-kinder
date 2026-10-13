import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PasswortFormular } from '@/komponenten/admin/ZugangFormulare'
import { Seite, Titel } from '@/komponenten/ui'
import { verlangeAnmeldung } from '@/lib/admin/zugang'

export const metadata: Metadata = { title: 'Passwort festlegen' }

export default function Passwort() {
  return (
    <Seite>
      <Titel>Passwort festlegen</Titel>
      <Suspense fallback={<p>Lädt …</p>}>
        <Inhalt />
      </Suspense>
    </Seite>
  )
}

async function Inhalt() {
  await verlangeAnmeldung()
  return <PasswortFormular />
}
