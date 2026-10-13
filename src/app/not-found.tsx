import { KnopfLink, Seite, Titel } from '@/komponenten/ui'

export default function NichtGefunden() {
  return (
    <Seite>
      <Titel>Seite nicht gefunden</Titel>
      <p className="text-lg">Diese Adresse gibt es nicht.</p>
      <KnopfLink href="/">Zur Startseite</KnopfLink>
    </Seite>
  )
}
