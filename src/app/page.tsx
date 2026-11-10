import { Suspense } from 'react'
import { KnopfLink, Seite, Titel } from '@/komponenten/ui'
import { Zaehler } from '@/komponenten/Zaehler'
import { ladeEinstellungen } from '@/lib/inhalte'
import { ladeFaq, Markdown } from '@/lib/rechtstext'

// Startseite: Appell, Mitmachen-Knopf, darunter einklappbare FAQs
export default async function Start() {
  const [{ petitionstext }, faq] = await Promise.all([ladeEinstellungen(), ladeFaq()])
  return (
    <Seite>
      <Titel>Ich bin für finanzielle Gerechtigkeit für Alleinerziehende-Familien.</Titel>
      {petitionstext ? (
        <div className="flex flex-col gap-4 text-lg leading-relaxed">
          {petitionstext.split(/\n\s*\n/).map((absatz, i) => (
            <p key={i}>{absatz}</p>
          ))}
        </div>
      ) : (
        <p className="border-2 border-dashed border-black p-4 text-lg">Hier steht bald der Petitionstext.</p>
      )}
      <Suspense fallback={null}>
        <Zaehler />
      </Suspense>
      <KnopfLink href="/mitmachen" className="self-stretch">Mitmachen</KnopfLink>
      {faq.length > 0 && (
        <section aria-labelledby="faq-titel" className="mt-6 flex flex-col gap-3">
          <h2 id="faq-titel" className="font-titel text-4xl uppercase">Häufige Fragen</h2>
          {faq.map((f) => (
            <details key={f.frage} className="group border-2 border-black bg-white">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 p-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {f.frage}
                <span aria-hidden className="text-2xl leading-none transition-transform group-open:rotate-45">+</span>
              </summary>
              <div className="border-t-2 border-black p-3">
                <Markdown text={f.antwort} />
              </div>
            </details>
          ))}
        </section>
      )}
    </Seite>
  )
}
