import type { Metadata } from 'next'
import { Seite, Titel } from '@/komponenten/ui'
import { Weitersagen } from '@/komponenten/Weitersagen'
import { datumLang, ladeEinstellungen } from '@/lib/inhalte'
import { appUrl } from '@/lib/mail'
import { einladungsText } from '@/lib/mailtexte'

export const metadata: Metadata = { title: 'Danke' }

// Nach der Registrierung (mit oder ohne Zitat). Ohne Ergebnis-Datum fällt der zweite Satz weg.
export default async function Danke() {
  const { ergebnisDatum } = await ladeEinstellungen()
  const einladung = einladungsText(appUrl('/mitmachen'))
  return (
    <Seite>
      <Titel>Danke, das ist stark.</Titel>
      {ergebnisDatum && <p className="text-xl">Alle Unterstützerinnen und Unterstützer werden am {datumLang(ergebnisDatum)} veröffentlicht.</p>}
      <section className="flex flex-col gap-3 border-t-2 border-black pt-6">
        <h2 className="font-titel text-3xl uppercase">Kolleginnen und Kollegen einladen</h2>
        <p>Je mehr mitmachen, desto lauter wird die Stimme für Alleinerziehende-Familien. Der Knopf öffnet Ihr Mailprogramm mit einem fertigen Text — Sie tragen nur noch die Empfänger ein.</p>
        <Weitersagen betreff={einladung.betreff} text={einladung.text} />
      </section>
    </Seite>
  )
}
