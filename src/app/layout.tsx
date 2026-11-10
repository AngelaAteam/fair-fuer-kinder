import type { Metadata, Viewport } from 'next'
import { Sofia_Sans, Sofia_Sans_Extra_Condensed } from 'next/font/google'
import Link from 'next/link'
import { Logo } from '@/komponenten/Logo'
import './globals.css'

// next/font legt die Schriften auf dem eigenen Server ab — kein Aufruf bei Google
const sofia = Sofia_Sans({ variable: '--font-sofia', subsets: ['latin'], display: 'swap' })
const sofiaTitel = Sofia_Sans_Extra_Condensed({
  variable: '--font-sofia-extra-condensed',
  subsets: ['latin'],
  weight: ['800'],
  display: 'swap',
})

export const metadata: Metadata = {
  title: { default: 'Fair für Kinder', template: '%s · Fair für Kinder' },
  description: 'Abgeordnete machen sich stark für finanzielle Gerechtigkeit für Alleinerziehende-Familien.',
  robots: { index: false, follow: false }, // bis zum Start
}

export const viewport: Viewport = { themeColor: '#ffff00' }

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="de" className={`${sofia.variable} ${sofiaTitel.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#inhalt" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-white focus:px-3 focus:py-2">
          Zum Inhalt
        </a>
        <header className="px-4 pt-4">
          <Link href="/" aria-label="Fair für Kinder – zur Startseite" className="inline-block">
            <Logo />
          </Link>
        </header>
        <main id="inhalt" className="flex flex-1 flex-col">
          {children}
        </main>
        <footer className="border-t-2 border-black px-4 py-6 text-sm">
          <nav aria-label="Rechtliches" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/stimmen" className="underline underline-offset-4">Alle Stimmen</Link>
            <Link href="/impressum" className="underline underline-offset-4">Impressum</Link>
            <Link href="/datenschutz" className="underline underline-offset-4">Datenschutz</Link>
          </nav>
        </footer>
      </body>
    </html>
  )
}
