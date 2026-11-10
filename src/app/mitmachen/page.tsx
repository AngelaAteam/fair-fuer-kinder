import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RegistrierenFormular } from '@/komponenten/Formulare'
import { Zaehler } from '@/komponenten/Zaehler'
import { Seite, Titel } from '@/komponenten/ui'
import { PARTEIEN } from '@/lib/parteien'
import { ladeDomainHinweis } from '@/lib/rechtstext'
import { turnstileSiteKey } from '@/lib/turnstile'

export const metadata: Metadata = { title: 'Mitmachen' }

// Registrierung; danach (freiwillig) ein Zitat im Dialog
export default async function Mitmachen() {
  const domains = await ladeDomainHinweis()
  return (
    <Seite>
      <Titel>Mitmachen</Titel>
      <p className="text-lg">Unterzeichnen können ausschließlich stimmberechtigte Mitglieder des Deutschen Bundestages sowie Ministerpräsidentinnen und Ministerpräsidenten der Bundesländer. Ihr Büro kann die Anmeldung in Ihrem Auftrag übernehmen. Alle Unterstützerinnen und Unterstützer werden gemeinsam veröffentlicht.</p>
      <Suspense fallback={null}>
        <Zaehler />
      </Suspense>
      <RegistrierenFormular siteKey={turnstileSiteKey()} parteien={PARTEIEN} domains={domains} />
    </Seite>
  )
}
