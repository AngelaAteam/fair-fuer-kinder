import type { Metadata } from 'next'
import { turnstileSiteKey } from '@/lib/turnstile'
import Link from 'next/link'
import { AnmeldeFormular } from '@/komponenten/admin/ZugangFormulare'
import { Seite, Titel } from '@/komponenten/ui'

export const metadata: Metadata = { title: 'Admin-Anmeldung' }

export default function Anmelden() {
  return (
    <Seite>
      <Titel>Admin</Titel>
      <AnmeldeFormular siteKey={turnstileSiteKey()} />
      <Link href="/admin/zugang-anfordern" className="underline underline-offset-4">Erstes Mal hier oder Passwort vergessen?</Link>
    </Seite>
  )
}
