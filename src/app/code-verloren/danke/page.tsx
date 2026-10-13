import type { Metadata } from 'next'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Anfrage erhalten' }

export default function AnfrageDanke() {
  return (
    <Seite>
      <Titel>Anfrage erhalten</Titel>
      <p className="text-lg">Danke! Wir prüfen deine Angaben und melden uns per E-Mail mit einem neuen Code.</p>
    </Seite>
  )
}
