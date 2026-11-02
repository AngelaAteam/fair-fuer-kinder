import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { db, rpc } from '@/lib/db'

export const metadata: Metadata = { title: 'Admin' }

type Zahlen = Record<'unbestaetigt' | 'eingereicht' | 'freigegeben' | 'abgelehnt' | 'zurueckgezogen' | 'nicht_im_sheet', number>

export default function Uebersicht() {
  return (
    <Suspense fallback={<p>Lädt …</p>}>
      <Inhalt />
    </Suspense>
  )
}

async function Inhalt() {
  await verlangeAdmin()
  const [[z], { data: protokoll }] = await Promise.all([
    rpc<Zahlen[]>('admin_uebersicht', {}),
    db().from('admin_protokoll').select('id, zeit, admin, aktion').order('zeit', { ascending: false }).limit(15),
  ])
  const kacheln: [string, number, string][] = [
    ['Unbestätigt', z.unbestaetigt, 'eingetragen, Mail-Link noch nicht geklickt'],
    ['Bestätigt', z.eingereicht, 'wartet auf deine Prüfung im Sheet'],
    ['Freigegeben', z.freigegeben, 'öffentlich ab dem Ergebnis-Datum'],
    ['Abgelehnt', z.abgelehnt, 'wird nicht veröffentlicht'],
    ['Zurückgezogen', z.zurueckgezogen, 'Satz und Daten gelöscht'],
  ]

  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-titel text-5xl uppercase">Übersicht</h1>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {kacheln.map(([titel, zahl, erklaerung]) => (
          <li key={titel} className="border-2 border-black p-3">
            <p className="font-titel text-5xl leading-none">{zahl}</p>
            <p className="mt-1 font-semibold">{titel}</p>
            <p className="text-sm">{erklaerung}</p>
          </li>
        ))}
      </ol>
      {z.nicht_im_sheet > 0 && (
        <p className="border-2 border-black bg-gelb p-3">
          {z.nicht_im_sheet} Einträge oder Rückzüge sind noch nicht im Google Sheet angekommen. Die Seite versucht es alle 15 Minuten
          erneut; sofort geht es unter <Link href="/admin/eintraege" className="underline">Einträge & Freigaben</Link>.
        </p>
      )}
      <section className="flex flex-col gap-3 border-t-2 border-black pt-6">
        <h2 className="font-titel text-3xl uppercase">Letzte Admin-Aktionen</h2>
        <p className="text-sm">Alles, was im Admin passiert, wird mit Zeit und Person gespeichert. Korrigierte Sätze behalten ihr Original.</p>
        {(protokoll ?? []).length === 0 ? (
          <p>Noch nichts.</p>
        ) : (
          <ul className="text-sm">
            {protokoll!.map((e) => (
              <li key={e.id}>
                {new Date(e.zeit).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })} · {e.admin} · {e.aktion.replace(/_/g, ' ')}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
