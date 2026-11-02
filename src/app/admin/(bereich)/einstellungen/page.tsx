import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EinstellungenFormular, ListenAbgleich } from '@/komponenten/admin/AdminFormulare'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { db } from '@/lib/db'

export const metadata: Metadata = { title: 'Texte, Datum & Listen' }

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
  const { data } = await db().from('einstellungen').select('petitionstext, ergebnis_datum, zugelassene_domains, domains_stand, abgeordnete_stand').eq('id', 1).single()
  const { count } = await db().from('abgeordnete').select('id', { count: 'exact', head: true }).eq('aktiv', true)
  const stand = (iso: string | null) => (iso ? new Date(iso).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : 'noch nie')
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-6">
        <h1 className="font-titel text-5xl uppercase">Texte & Datum</h1>
        <EinstellungenFormular petitionstext={data?.petitionstext ?? ''} ergebnisDatum={data?.ergebnis_datum ?? ''} />
      </section>
      <section className="flex max-w-2xl flex-col gap-4 border-t-2 border-black pt-6">
        <h2 className="font-titel text-3xl uppercase">Listen aus dem Google Sheet</h2>
        <p>
          Wer mitmachen darf, steht im Google Sheet: der Tab <strong>„Zugelassene Domains“</strong> und der Tab <strong>„Abgeordnete“</strong>.
          Änderungen dort übernimmt die Seite automatisch alle 15 Minuten, oder sofort mit dem Knopf.
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="font-semibold">Zugelassene Domains</dt>
          <dd>{(data?.zugelassene_domains ?? []).map((d: string) => '@' + d).join(', ') || '—'} <span className="text-sm">(Stand: {stand(data?.domains_stand)})</span></dd>
          <dt className="font-semibold">Abgeordnete</dt>
          <dd>{count ?? 0} in der Liste <span className="text-sm">(Stand: {stand(data?.abgeordnete_stand)})</span></dd>
        </dl>
        {(!process.env.DOMAIN_LISTE_URL || !process.env.ABGEORDNETE_LISTE_URL) && (
          <p className="border-2 border-black bg-gelb p-3 text-sm">
            Noch nicht mit dem Google Sheet verbunden ({[!process.env.DOMAIN_LISTE_URL && 'Domains', !process.env.ABGEORDNETE_LISTE_URL && 'Abgeordnete'].filter(Boolean).join(', ')}).
            Bis dahin gilt die zuletzt gespeicherte Domain-Liste.
          </p>
        )}
        <ListenAbgleich />
      </section>
    </div>
  )
}
