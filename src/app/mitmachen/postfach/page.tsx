import type { Metadata } from 'next'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Postfach prüfen' }

// Zwischen-Screen nach dem Absenden: Double-Opt-in
export default function Postfach() {
  return (
    <Seite>
      <Titel>Schau in dein Postfach</Titel>
      <p className="text-lg">Wir haben dir eine E-Mail mit einem Bestätigungslink geschickt. Der Link ist 48 Stunden gültig.</p>
      <p>Keine Mail da? Schau im Spam-Ordner nach oder gib deinen Code noch einmal ein.</p>
    </Seite>
  )
}
