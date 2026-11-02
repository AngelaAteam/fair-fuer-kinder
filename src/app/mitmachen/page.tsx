import type { Metadata } from 'next'
import { Suspense } from 'react'
import { MitmachenFormular } from '@/komponenten/Formulare'
import { Seite, Titel } from '@/komponenten/ui'
import { abgeordneteAuswahl, zugelasseneDomains } from '@/lib/liste'
import { turnstileSiteKey } from '@/lib/turnstile'

export const metadata: Metadata = { title: 'Mitmachen' }

// Schritt 2: Namen aus der Liste wählen + E-Mail-Adresse mit zugelassener Domain
export default function Mitmachen() {
  return (
    <Seite>
      <Titel>Mitmachen</Titel>
      <p className="text-lg">
        Wählen Sie Ihren Namen und geben Sie Ihre dienstliche E-Mail-Adresse an. Wir schicken Ihnen einen Link zur Bestätigung.
      </p>
      <Suspense fallback={<p>Lädt …</p>}>
        <Formular />
      </Suspense>
    </Seite>
  )
}

async function Formular() {
  const [personen, domains] = await Promise.all([abgeordneteAuswahl(), zugelasseneDomains()])
  if (personen.length === 0) {
    return <p className="border-2 border-black bg-gelb p-3">Die Liste der Abgeordneten wird gerade eingerichtet. Bitte versuchen Sie es etwas später noch einmal.</p>
  }
  return <MitmachenFormular siteKey={turnstileSiteKey()} personen={personen} domains={domains} />
}
