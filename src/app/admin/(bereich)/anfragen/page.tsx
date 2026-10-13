import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Anfragen } from '@/komponenten/admin/Anfragen'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { db } from '@/lib/db'

export const metadata: Metadata = { title: '„Code verloren?“' }

export default function AnfragenSeite() {
  return (
    <Suspense fallback={<p>Lädt …</p>}>
      <Inhalt />
    </Suspense>
  )
}

async function Inhalt() {
  await verlangeAdmin()
  const [{ data: anfragen }, { data: personen }] = await Promise.all([
    db().from('code_anfragen').select('id, name, partei, email, erstellt_am').eq('status', 'offen').order('erstellt_am'),
    db().from('abgeordnete').select('id, name, partei, email').order('name'),
  ])
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-titel text-5xl uppercase">„Code verloren?“</h1>
      <p>
        Prüfe jede Anfrage: Passt die E-Mail-Adresse zur Person (z. B. @bundestag.de oder bekanntes Büro)? Dann wähle die Person aus
        der Liste — sie bekommt einen neuen Code an die Adresse aus der Anfrage, der alte wird gesperrt.
      </p>
      <Anfragen anfragen={anfragen ?? []} personen={personen ?? []} />
    </div>
  )
}
