import type { Metadata } from 'next'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Datenschutzerklärung' }

export default function Rechtstext() {
  return (
    <Seite>
      <Titel>Datenschutzerklärung</Titel>
      <p className="border-2 border-dashed border-black p-4">Text folgt.</p>
    </Seite>
  )
}
