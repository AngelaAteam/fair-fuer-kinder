'use client'

import { Knopf, Seite, Titel } from '@/komponenten/ui'

// Zeigt nie technische Details — die stehen nur im Server-Protokoll
export default function Fehler({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <Seite>
      <Titel>Da ist etwas schiefgegangen</Titel>
      <p className="text-lg">Bitte versuchen Sie es gleich noch einmal.</p>
      <Knopf type="button" onClick={() => retry()}>Noch einmal versuchen</Knopf>
    </Seite>
  )
}
