import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Moderation, type Eintrag } from '@/komponenten/admin/Moderation'
import { adresseZuName } from '@/lib/adresse'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { db } from '@/lib/db'

export const metadata: Metadata = { title: 'Einträge prüfen' }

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
    .select('id, status, satz, email, eingereicht_am, abgeordnete(name, partei, vorname, nachname)')
    .in('status', ['eingereicht', 'freigegeben', 'abgelehnt', 'zurueckgezogen'])
    .order('eingereicht_am', { ascending: true })
  const eintraege: Eintrag[] = (data ?? []).map((t) => {
    const a = (Array.isArray(t.abgeordnete) ? t.abgeordnete[0] : t.abgeordnete) as { name: string; partei: string; vorname: string; nachname: string } | null
    return {
      id: t.id,
      status: t.status,
      satz: t.satz,
      eingereicht_am: t.eingereicht_am,
      name: a?.name ?? '?',
      partei: a?.partei ?? '?',
      email: t.email,
      adresscheck: t.email && a ? adresseZuName(t.email, a.vorname, a.nachname) : null,
    }
  })
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-titel text-5xl uppercase">Einträge prüfen</h1>
      <p>
        Nur freigegebene Einträge erscheinen öffentlich. Achte auf die Ampel: Passt die Adresse nicht zum Namen, frag im Büro nach,
        bevor du freigibst. Ablehnen gibt den Namen wieder frei. Korrigiere höchstens Tippfehler.
      </p>
      <Moderation eintraege={eintraege} />
    </div>
  )
}
