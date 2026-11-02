import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FreigabenKnopf, NachtragenKnopf } from '@/komponenten/admin/AdminFormulare'
import { Moderation, type Eintrag } from '@/komponenten/admin/Moderation'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { db } from '@/lib/db'
import { sheetVerbunden } from '@/lib/sheet'

export const metadata: Metadata = { title: 'Einträge & Freigaben' }

export default function Eintraege() {
  return (
    <Suspense fallback={<p>Lädt …</p>}>
      <Inhalt />
    </Suspense>
  )
}

async function Inhalt() {
  await verlangeAdmin()
  const { data } = await db()
    .from('teilnahmen')
    .select('id, status, name, partei, email, satz, eingereicht_am, im_sheet')
    .in('status', ['eingereicht', 'freigegeben', 'abgelehnt', 'geloescht'])
    .order('eingereicht_am', { ascending: true })
  const eintraege: Eintrag[] = (data ?? []).map((t) => ({
    id: t.id,
    status: t.status,
    satz: t.satz,
    eingereicht_am: t.eingereicht_am,
    name: t.name ?? '(gelöscht)',
    partei: t.partei ?? '',
    email: t.email,
    imSheet: t.im_sheet,
  }))
  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-titel text-5xl uppercase">Einträge & Freigaben</h1>
      <section className="flex max-w-2xl flex-col gap-3 border-2 border-black p-4">
        <h2 className="font-titel text-2xl uppercase">Prüfen im Google Sheet</h2>
        <p className="text-sm">
          Jede Registrierung steht im Sheet im Tab <strong>„Unterstützer“</strong>, mit den Spalten „Domain offiziell?“ und
          „Name auf Liste?“. Trag dort in <strong>„Freigeben“</strong> ja oder nein ein und übernimm es dann mit diesem Knopf.
          Leere Zeilen bleiben unentschieden.
        </p>
        {sheetVerbunden() ? (
          <>
            <FreigabenKnopf />
            <NachtragenKnopf />
          </>
        ) : (
          <p className="border-2 border-black bg-white p-3 text-sm">Das Google Sheet ist noch nicht verbunden (siehe README, „Google Sheet verbinden“).</p>
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-titel text-3xl uppercase">Alle Einträge</h2>
        <p className="text-sm">Du kannst hier auch direkt freigeben oder ablehnen; maßgeblich ist, was zuletzt übernommen wurde. Korrigiere höchstens Tippfehler. „Löschen“ nur auf Wunsch der Person.</p>
        <Moderation eintraege={eintraege} />
      </section>
    </div>
  )
}
