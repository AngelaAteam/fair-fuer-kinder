import Link from 'next/link'
import { abmelden } from '@/app/admin/zugang-aktionen'
import { kleinKnopf } from '@/komponenten/ui'

const MENUE = [
  ['/admin', 'Übersicht'],
  ['/admin/personen', 'Personen & Versand'],
  ['/admin/import', 'Liste importieren'],
  ['/admin/eintraege', 'Einträge prüfen'],
  ['/admin/anfragen', '„Code verloren?“'],
  ['/admin/einstellungen', 'Texte & Datum'],
] as const

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6">
      <nav aria-label="Admin" className="flex flex-wrap items-center gap-2 border-b-2 border-black pb-4">
        {MENUE.map(([href, text]) => (
          <Link key={href} href={href} className={kleinKnopf}>{text}</Link>
        ))}
        <form action={abmelden} className="ml-auto">
          <button className={kleinKnopf}>Abmelden</button>
        </form>
      </nav>
      {children}
    </div>
  )
}
