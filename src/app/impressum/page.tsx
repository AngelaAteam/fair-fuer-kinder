import type { Metadata } from 'next'
import { Seite, Titel } from '@/komponenten/ui'
import { ladeRechtstext, Markdown } from '@/lib/rechtstext'

export const metadata: Metadata = { title: 'Impressum' }

// Text steht in inhalte/rechtstexte/impressum.md
export default async function Rechtstext() {
  return (
    <Seite>
      <Titel>Impressum</Titel>
      <Markdown text={await ladeRechtstext('impressum')} />
    </Seite>
  )
}
