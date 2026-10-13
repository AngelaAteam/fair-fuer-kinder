'use client'

import { useState } from 'react'

// Nutzt das Teilen-Menü des Handys; am Computer wird der Link kopiert.
export function Teilen({ titel, text }: { titel: string; text: string }) {
  const [meldung, setMeldung] = useState('')
  async function teilen() {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: titel, text, url })
      else {
        await navigator.clipboard.writeText(url)
        setMeldung('Link kopiert')
      }
    } catch {
      /* Teilen abgebrochen */
    }
  }
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={teilen} className="min-h-11 border-2 border-black bg-white px-4 font-titel text-xl uppercase hover:bg-black hover:text-white">
        Teilen
      </button>
      <span role="status" className="text-sm">{meldung}</span>
    </div>
  )
}
