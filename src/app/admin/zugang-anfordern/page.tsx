import type { Metadata } from 'next'
import { turnstileSiteKey } from '@/lib/turnstile'
import { ZugangAnfordernFormular } from '@/komponenten/admin/ZugangFormulare'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Zugang anfordern' }

export default function ZugangAnfordern() {
  return (
    <Seite>
      <Titel>Zugang anfordern</Titel>
      <p>Gib deine E-Mail-Adresse ein. Ist sie für den Admin-Bereich freigegeben, bekommst du einen Link, mit dem du dein Passwort festlegst.</p>
      <ZugangAnfordernFormular siteKey={turnstileSiteKey()} />
    </Seite>
  )
}
