import type { Metadata } from 'next'
import { Seite, Titel } from '@/komponenten/ui'
import { ladeRechtstext, Markdown } from '@/lib/rechtstext'

export const metadata: Metadata = { title: 'Datenschutzerklärung' }

// Text steht in inhalte/rechtstexte/datenschutz.md
export default async function Rechtstext() {
  return (
    <Seite>
      <Titel>Datenschutz­erklärung</Titel>
      <Markdown text={await ladeRechtstext('datenschutz')} />
    </Seite>
  )
}
