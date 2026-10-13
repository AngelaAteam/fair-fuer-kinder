'use client'

import Script from 'next/script'
import { useCallback, useEffect, useRef } from 'react'

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

/**
 * Captcha von Cloudflare, meist unsichtbar: Nur bei Verdacht erscheint ein Kästchen zum Anklicken.
 * Legt ein verstecktes Feld „cf-turnstile-response“ ins Formular, das der Server prüft.
 * `neu` ändert sich nach jedem Absenden — dann wird ein frisches Ergebnis geholt (jedes gilt nur einmal).
 */
export function Turnstile({ siteKey, neu }: { siteKey: string; neu?: unknown }) {
  const feld = useRef<HTMLDivElement>(null)
  const id = useRef<string | null>(null)

  const zeichnen = useCallback(() => {
    if (!feld.current || !window.turnstile || id.current) return
    id.current = window.turnstile.render(feld.current, {
      sitekey: siteKey,
      appearance: 'interaction-only',
      language: 'de',
      size: 'flexible',
    })
  }, [siteKey])

  // Skript schon geladen (z. B. nach Seitenwechsel)? Dann sofort zeichnen; beim Verlassen entfernen.
  useEffect(() => {
    zeichnen()
    return () => {
      if (id.current) window.turnstile?.remove(id.current)
      id.current = null
    }
  }, [zeichnen])

  useEffect(() => {
    if (id.current) window.turnstile?.reset(id.current)
  }, [neu])

  if (!siteKey) return null
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={zeichnen} />
      <div ref={feld} />
    </>
  )
}
