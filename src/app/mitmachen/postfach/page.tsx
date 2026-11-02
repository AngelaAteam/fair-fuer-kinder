import type { Metadata } from 'next'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Postfach prüfen' }

// Nach dem Eintragen: Double-Opt-in
export default function Postfach() {
  return (
    <Seite>
      <Titel>Fast geschafft</Titel>
      <p className="text-lg">
        Wir haben Ihnen eine E-Mail geschickt. Bitte bestätigen Sie Ihren Eintrag mit dem Link darin. Er ist 48 Stunden gültig.
      </p>
      <p>Keine Mail da? Schauen Sie bitte im Spam-Ordner nach oder tragen Sie sich noch einmal ein.</p>
    </Seite>
  )
}
