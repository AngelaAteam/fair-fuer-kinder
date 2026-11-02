import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EinladungKopieren, EinstellungenFormular } from '@/komponenten/admin/AdminFormulare'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { db } from '@/lib/db'
import { appUrl } from '@/lib/mail'
import { einladungsText } from '@/lib/mailtexte'

export const metadata: Metadata = { title: 'Texte, Datum & Einladung' }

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
  const einladung = einladungsText(appUrl('/mitmachen'), process.env.MAIL_ABSENDER_NAME ?? 'Fair für Kinder')
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-6">
        <h1 className="font-titel text-5xl uppercase">Texte & Datum</h1>
        <EinstellungenFormular petitionstext={data?.petitionstext ?? ''} ergebnisDatum={data?.ergebnis_datum ?? ''} />
      </section>
      <section className="flex max-w-2xl flex-col gap-3 border-t-2 border-black pt-6">
        <h2 className="font-titel text-3xl uppercase">Einladung</h2>
        <p className="text-sm">Vorlage zum Kopieren für euren eigenen Versand (Mail, Newsletter). Ohne Code — mitmachen kann, wer den Link hat.</p>
        <EinladungKopieren betreff={einladung.betreff} text={einladung.text} />
      </section>
    </div>
  )
}
