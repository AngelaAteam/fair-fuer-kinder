import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PersonenListe, Versand } from '@/komponenten/admin/Personen'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { hatTeilgenommen, type Person } from '@/lib/admin/typen'
import { rpc } from '@/lib/db'

export const metadata: Metadata = { title: 'Abgeordnete & Einladungen' }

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
  const aktive = personen.filter((p) => p.aktiv)
  const offen = aktive.filter((p) => p.email && !p.unzustellbar && !p.einladung_versendet_am && !hatTeilgenommen(p)).length
  const ohneMail = aktive.filter((p) => !p.email).length
  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-titel text-5xl uppercase">Abgeordnete & Einladungen</h1>
      <Versand offen={offen} ohneMail={ohneMail} />
      <PersonenListe personen={aktive} />
    </div>
  )
}
