import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PersonenListe, Versand } from '@/komponenten/admin/Personen'
import { verlangeAdmin } from '@/lib/admin/zugang'
import type { Person } from '@/lib/admin/typen'
import { rpc } from '@/lib/db'

export const metadata: Metadata = { title: 'Personen & Versand' }

export default function Personen() {
  return (
    <Suspense fallback={<p>Lädt …</p>}>
      <Inhalt />
    </Suspense>
  )
}

async function Inhalt() {
  await verlangeAdmin()
  const personen = await rpc<Person[]>('admin_personen', {})
  const offen = personen.filter(
    (p) => p.email && !p.unzustellbar && !p.einladung_versendet_am && !['bestaetigt', 'eingereicht', 'freigegeben'].includes(p.teilnahme_status ?? ''),
  ).length
  const brief = personen.filter((p) => (!p.email || p.unzustellbar) && !['bestaetigt', 'eingereicht', 'freigegeben'].includes(p.teilnahme_status ?? '')).length
  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-titel text-5xl uppercase">Personen & Versand</h1>
      <Versand offen={offen} brief={brief} />
      <PersonenListe personen={personen} />
    </div>
  )
}
