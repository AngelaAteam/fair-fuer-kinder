import type { Metadata } from 'next'
import Link from 'next/link'
import { SatzFeld } from '@/komponenten/SatzFeld'
import { KnopfLink, RohbauHinweis, Seite } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Dein Satz' }

// Screen 3: Satz vervollständigen. Name und Partei kommen aus dem Code, nie aus einer Eingabe.
export default function Satz() {
  const person = { name: 'Erika Musterfrau', partei: 'Beispielpartei' } // Rohbau
  return (
    <Seite>
      <form className="flex flex-col gap-5">
        <h1 className="font-titel text-4xl uppercase leading-[0.95]">
          Ich, <span className="bg-gelb px-1">{person.name}</span>, bin für finanzielle Gerechtigkeit, weil …
        </h1>
        <p className="text-sm">Name und Partei ({person.partei}) stammen aus deinem Einladungscode.</p>
        <SatzFeld />
        <label className="flex items-start gap-3 text-base">
          <input type="checkbox" name="einwilligung" required className="mt-1 size-6 shrink-0 accent-black" />
          <span>
            Ich bin einverstanden, dass mein Name, meine Partei und mein Satz auf dieser Seite veröffentlicht werden. Ich kann das
            jederzeit über den Link in der Bestätigungs-Mail zurückziehen. Mehr dazu in der{' '}
            <Link href="/datenschutz" className="underline underline-offset-4">Datenschutzerklärung</Link>.
          </span>
        </label>
        <RohbauHinweis>Das Formular speichert noch nichts.</RohbauHinweis>
        <KnopfLink href="/danke">Absenden</KnopfLink>
      </form>
    </Seite>
  )
}
