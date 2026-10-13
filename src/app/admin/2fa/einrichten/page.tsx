import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { ZweiFaktorEinrichten } from '@/komponenten/admin/ZugangFormulare'
import { Seite, Titel } from '@/komponenten/ui'
import { verlangeAnmeldung } from '@/lib/admin/zugang'

export const metadata: Metadata = { title: 'Zwei-Faktor einrichten' }

export default function Einrichten() {
  return (
    <Seite>
      <Titel>Zwei-Faktor einrichten</Titel>
      <p>
        Zusätzlich zum Passwort fragt der Admin-Bereich bei jeder Anmeldung nach einem Code aus einer App auf deinem Handy. So
        kommt niemand hinein, selbst wenn das Passwort bekannt wird.
      </p>
      <Suspense fallback={<p>Lädt …</p>}>
        <Inhalt />
      </Suspense>
    </Seite>
  )
}

async function Inhalt() {
  const { sb } = await verlangeAnmeldung()
  // Wer schon eine App verbunden hat, darf hier keine zweite anlegen
  const { data } = await sb.auth.mfa.listFactors()
  if (data?.totp.length) redirect('/admin/2fa')
  return <ZweiFaktorEinrichten />
}
