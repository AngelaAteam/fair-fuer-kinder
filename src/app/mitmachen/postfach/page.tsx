import type { Metadata } from 'next'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Postfach prüfen' }

// Zwischen-Screen nach dem Absenden: Double-Opt-in
export default function Postfach() {
  return (
    <Seite>
      <Titel>Bitte prüfen Sie Ihr Postfach</Titel>
      <p className="text-lg">Wir haben Ihnen eine E-Mail mit einem Bestätigungslink geschickt. Der Link ist 48 Stunden gültig.</p>
      <p>Keine Mail da? Schauen Sie bitte im Spam-Ordner nach oder geben Sie Ihren Code noch einmal ein.</p>
    </Seite>
  )
}
