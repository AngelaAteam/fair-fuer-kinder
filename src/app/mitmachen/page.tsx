import type { Metadata } from 'next'
import { EintragenFormular } from '@/komponenten/Formulare'
import { Seite, Titel } from '@/komponenten/ui'
import { PARTEIEN } from '@/lib/parteien'
import { turnstileSiteKey } from '@/lib/turnstile'

export const metadata: Metadata = { title: 'Mitmachen' }

// Schritt 1: Name, Partei, E-Mail, Satz — danach Bestätigung per Mail
export default function Mitmachen() {
  return (
    <Seite>
      <Titel>Mitmachen</Titel>
      <p className="text-lg">
        Tragen Sie sich ein und vervollständigen Sie den Satz. Danach schicken wir Ihnen einen Link zur Bestätigung. Alle Stimmen werden
        gemeinsam veröffentlicht.
      </p>
      <EintragenFormular siteKey={turnstileSiteKey()} parteien={PARTEIEN} />
    </Seite>
  )
}
