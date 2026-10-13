import type { Metadata } from 'next'
import { turnstileSiteKey } from '@/lib/turnstile'
import Link from 'next/link'
import { MitmachenFormular } from '@/komponenten/Formulare'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Mitmachen' }

// Screen 2: Einladungscode + E-Mail
export default function Mitmachen() {
  return (
    <Seite>
      <Titel>Mitmachen</Titel>
      <p className="text-lg">
        Geben Sie Ihren persönlichen Einladungscode und eine E-Mail-Adresse ein. Wir schicken Ihnen einen Link zur Bestätigung.
      </p>
      <MitmachenFormular siteKey={turnstileSiteKey()} />
      <Link href="/code-verloren" className="text-lg underline underline-offset-4">Code verloren?</Link>
    </Seite>
  )
}
