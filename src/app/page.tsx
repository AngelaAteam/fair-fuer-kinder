import { KnopfLink, Seite, Titel } from '@/komponenten/ui'
import { ladeEinstellungen } from '@/lib/inhalte'

// Screen 1: Intro
export default async function Start() {
  const { petitionstext } = await ladeEinstellungen()
  return (
    <Seite farbe="gruen">
      <Titel>Ich bin für finanzielle Gerechtigkeit für Alleinerziehende-Familien.</Titel>
      {petitionstext ? (
        <div className="whitespace-pre-line text-lg leading-relaxed">{petitionstext}</div>
      ) : (
        <p className="border-2 border-dashed border-black p-4 text-lg">
          Hier steht bald der Petitionstext.
        </p>
      )}
      <KnopfLink href="/mitmachen" className="mt-auto self-stretch">Mitmachen</KnopfLink>
    </Seite>
  )
}
