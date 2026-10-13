'use client'

import { useState } from 'react'

export const MAX_ZEICHEN = 280

// Freitext mit Zeichenzähler. Der Zähler wird für Screenreader nur am Ende angesagt.
export function SatzFeld() {
  const [text, setText] = useState('')
  const rest = MAX_ZEICHEN - text.length
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="satz" className="sr-only">Dein Grund</label>
      <textarea
        id="satz"
        name="satz"
        rows={5}
        maxLength={MAX_ZEICHEN}
        required
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="… meine Mama mit einer Alleinerziehenden groß wurde."
        aria-describedby="satz-zaehler"
        className="border-2 border-black bg-white p-3 text-lg"
      />
      <p id="satz-zaehler" className="self-end text-sm" aria-live={rest <= 20 ? 'polite' : 'off'}>
        noch {rest} von {MAX_ZEICHEN} Zeichen
      </p>
    </div>
  )
}
