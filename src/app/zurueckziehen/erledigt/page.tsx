import type { Metadata } from 'next'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Zurückgezogen' }

export default function Erledigt() {
  return (
    <Seite>
      <Titel>Ihr Eintrag ist zurückgezogen</Titel>
      <p className="text-lg">Ihr Satz ist gelöscht und erscheint nicht mehr auf der Seite.</p>
    </Seite>
  )
}
