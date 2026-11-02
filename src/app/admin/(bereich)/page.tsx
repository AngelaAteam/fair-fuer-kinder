import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { db, rpc } from '@/lib/db'

export const metadata: Metadata = { title: 'Admin' }

type Zahlen = Record<'liste' | 'versendet' | 'unzustellbar' | 'bestaetigt' | 'wartet' | 'freigegeben' | 'abgelehnt' | 'zurueckgezogen', number>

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
    ['Abgeordnete', z.liste, 'in der Liste aus dem Google Sheet'],
    ['Eingeladen', z.versendet, 'Einladungs-Mail verschickt'],
    ['Bestätigt', z.bestaetigt, 'Mail-Link angeklickt (Name belegt)'],
    ['Wartet auf Prüfung', z.wartet, 'Satz geschrieben, noch nicht freigegeben'],
    ['Freigegeben', z.freigegeben, 'öffentlich sichtbar (ab Ergebnis-Datum)'],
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
      <ul className="flex flex-col gap-1">
        {z.wartet > 0 && <li><Link href="/admin/eintraege" className="underline">{z.wartet} Einträge warten auf deine Prüfung →</Link></li>}
        {z.unzustellbar > 0 && <li><Link href="/admin/personen" className="underline">{z.unzustellbar} Einladungen kamen als unzustellbar zurück →</Link></li>}
        <li className="text-sm">Abgelehnt: {z.abgelehnt} · Zurückgezogen: {z.zurueckgezogen}</li>
      </ul>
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
