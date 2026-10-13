import type { Metadata } from 'next'
import Link from 'next/link'
import { Feld, KnopfLink, RohbauHinweis, Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Mitmachen' }

// Screen 2: Einladungscode + E-Mail
export default function Mitmachen() {
  return (
    <Seite>
      <Titel>Mitmachen</Titel>
      <p className="text-lg">
        Gib deinen persönlichen Einladungscode und eine E-Mail-Adresse ein. Wir schicken dir einen Link zur Bestätigung.
      </p>
      <form className="flex flex-col gap-5" noValidate>
        <Feld
          id="code"
          label="Einladungscode"
          hinweis="8 Zeichen, steht in deiner Einladung"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={9}
          className="min-h-12 border-2 border-black bg-white px-3 font-mono text-2xl uppercase tracking-[0.3em]"
          required
        />
        <Feld id="email" label="E-Mail-Adresse" type="email" autoComplete="email" inputMode="email" required />
        <RohbauHinweis>Das Formular speichert noch nichts. Der Knopf zeigt den nächsten Screen.</RohbauHinweis>
        <KnopfLink href="/mitmachen/postfach">Weiter</KnopfLink>
      </form>
      <Link href="/code-verloren" className="text-lg underline underline-offset-4">Code verloren?</Link>
    </Seite>
  )
}
