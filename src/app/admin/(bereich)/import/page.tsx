import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CsvImport, PersonFormular } from '@/komponenten/admin/AdminFormulare'
import { verlangeAdmin } from '@/lib/admin/zugang'

export const metadata: Metadata = { title: 'Liste importieren' }

export default function Import() {
  return (
    <Suspense fallback={<p>Lädt …</p>}>
      <Inhalt />
    </Suspense>
  )
}

async function Inhalt() {
  await verlangeAdmin()
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h1 className="font-titel text-5xl uppercase">Liste importieren</h1>
        <p>
          Eine CSV-Datei (z. B. aus Excel „Speichern unter → CSV“) mit den Spalten <strong>Name</strong>, <strong>Partei</strong>,{' '}
          <strong>E-Mail</strong> und optional <strong>Wahlkreis</strong>. Du siehst erst eine Vorschau, importiert wird erst nach deinem Klick.
          Personen, deren E-Mail schon in der Liste ist, werden übersprungen.
        </p>
        <CsvImport />
      </section>
      <section className="flex flex-col gap-4 border-t-2 border-black pt-6">
        <h2 className="font-titel text-3xl uppercase">Einzelne Person hinzufügen</h2>
        <PersonFormular />
      </section>
    </div>
  )
}
