import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EinstellungenFormular } from '@/komponenten/admin/AdminFormulare'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { db } from '@/lib/db'

export const metadata: Metadata = { title: 'Texte & Datum' }

export default function Einstellungen() {
  return (
    <Suspense fallback={<p>Lädt …</p>}>
      <Inhalt />
    </Suspense>
  )
}

async function Inhalt() {
  await verlangeAdmin()
  // Direkt aus der Datenbank, nicht aus dem Zwischenspeicher — hier soll immer der aktuelle Stand stehen
  const { data } = await db().from('einstellungen').select('petitionstext, ergebnis_datum').eq('id', 1).single()
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-titel text-5xl uppercase">Texte & Datum</h1>
      <EinstellungenFormular petitionstext={data?.petitionstext ?? ''} ergebnisDatum={data?.ergebnis_datum ?? ''} />
    </div>
  )
}
