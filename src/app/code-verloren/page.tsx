import type { Metadata } from 'next'
import { turnstileSiteKey } from '@/lib/turnstile'
import { CodeVerlorenFormular } from '@/komponenten/Formulare'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Code verloren?' }

// Fallback: Anfrage landet im Admin zur manuellen Prüfung
export default function CodeVerloren() {
  return (
    <Seite>
      <Titel>Code verloren?</Titel>
      <p className="text-lg">Kein Problem. Wir prüfen Ihre Anfrage von Hand und schicken Ihnen einen neuen Code.</p>
      <CodeVerlorenFormular siteKey={turnstileSiteKey()} />
    </Seite>
  )
}
