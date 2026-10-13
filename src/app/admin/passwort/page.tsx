import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PasswortFormular, ZweiFaktorFormular } from '@/komponenten/admin/ZugangFormulare'
import { Seite, Titel } from '@/komponenten/ui'
import { brauchtZweiFaktor, verlangeAnmeldung } from '@/lib/admin/zugang'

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
  const { sb } = await verlangeAnmeldung()
  if (await brauchtZweiFaktor(sb)) {
    return (
      <>
        <p>Zur Sicherheit erst der Code aus deiner Authenticator-App, dann das neue Passwort.</p>
        <ZweiFaktorFormular weiter="/admin/passwort" />
      </>
    )
  }
  return <PasswortFormular />
}
