'use client'

import { useState } from 'react'

/**
 * Einladung an Kolleginnen und Kollegen: Der Knopf öffnet das Mailprogramm mit fertigem
 * Betreff und Text — Empfänger eintragen, absenden. Zusätzlich lässt sich der Text kopieren.
 */
export function Weitersagen({ betreff, text }: { betreff: string; text: string }) {
  const [kopiert, setKopiert] = useState(false)
  const mailto = `mailto:?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}`
  return (
    <div className="flex flex-col gap-3">
      <a
        href={mailto}
        className="inline-flex min-h-12 items-center justify-center bg-magenta px-6 py-3 text-center font-titel text-2xl uppercase tracking-wide text-black hover:bg-black hover:text-white"
      >
        Einladung per E-Mail senden
      </a>
      <details className="border-2 border-black bg-white text-sm">
        <summary className="min-h-11 cursor-pointer px-3 py-2 font-semibold">Text ansehen oder kopieren</summary>
        <div className="flex flex-col gap-2 border-t-2 border-black p-3">
          <p className="font-semibold">{betreff}</p>
          <p className="whitespace-pre-line">{text}</p>
          <button
            type="button"
            className="min-h-11 self-start border-2 border-black px-3 font-semibold hover:bg-black hover:text-white"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`${betreff}\n\n${text}`)
                setKopiert(true)
              } catch {
                /* Kopieren nicht erlaubt */
              }
            }}
          >
            {kopiert ? 'Kopiert ✓' : 'Text kopieren'}
          </button>
        </div>
      </details>
    </div>
  )
}
