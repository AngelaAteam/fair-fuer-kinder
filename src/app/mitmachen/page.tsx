import type { Metadata } from 'next'
import { RegistrierenFormular } from '@/komponenten/Formulare'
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
      <p className="text-lg">Zeigen Sie, dass Sie Alleinerziehende-Familien unterstützen. Alle Unterstützerinnen und Unterstützer werden gemeinsam veröffentlicht.</p>
      <RegistrierenFormular siteKey={turnstileSiteKey()} parteien={PARTEIEN} domains={domains} />
    </Seite>
  )
}
