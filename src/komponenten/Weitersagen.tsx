'use client'

import { useState } from 'react'

/** Einladung an Kolleginnen und Kollegen: Teilen-Menü am Handy, sonst Text kopieren */
export function Weitersagen({ betreff, text }: { betreff: string; text: string }) {
  const [meldung, setMeldung] = useState('')
  async function teilen() {
    try {
      if (navigator.share) await navigator.share({ title: betreff, text })
      else {
        await navigator.clipboard.writeText(text)
        setMeldung('Text kopiert — jetzt in eine Mail einfügen.')
      }
    } catch {
      /* Teilen abgebrochen */
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <textarea readOnly value={text} rows={9} aria-label="Einladungstext" className="border-2 border-black bg-white p-3 text-sm" />
      <button type="button" onClick={teilen} className="min-h-12 bg-magenta px-6 py-3 font-titel text-2xl uppercase tracking-wide text-black hover:bg-black hover:text-white">
        Einladung teilen
      </button>
      <p role="status" className="text-sm">{meldung}</p>
    </div>
  )
}
