import type { Metadata } from 'next'
import { Feld, KnopfLink, RohbauHinweis, Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Code verloren?' }

// Fallback: Anfrage landet im Admin zur manuellen Prüfung
export default function CodeVerloren() {
  return (
    <Seite>
      <Titel>Code verloren?</Titel>
      <p className="text-lg">Kein Problem. Wir prüfen deine Anfrage von Hand und schicken dir einen neuen Code.</p>
      <form className="flex flex-col gap-5">
        <Feld id="name" label="Vor- und Nachname" autoComplete="name" required />
        <Feld id="partei" label="Partei / Fraktion" required />
        <Feld id="email" label="E-Mail-Adresse" type="email" autoComplete="email" hinweis="Am besten deine offizielle Bundestags-Adresse, dann geht die Prüfung schneller." required />
        <RohbauHinweis>Das Formular speichert noch nichts.</RohbauHinweis>
        <KnopfLink href="/">Anfrage senden</KnopfLink>
      </form>
    </Seite>
  )
}
