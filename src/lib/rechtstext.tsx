import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { ReactNode } from 'react'

/**
 * Liest einen Rechtstext aus inhalte/rechtstexte/*.md und macht daraus Seiteninhalt.
 * Kann nur das Nötigste (## Überschrift, Absätze, - Listen, **fett**, > Hinweis) —
 * und gibt alles als Text aus, nie als HTML. So kann keine Datei Code einschleusen.
 */
/** FAQ: inhalte/faq.md — „## Frage“, darunter die Antwort */
export async function ladeFaq(): Promise<{ frage: string; antwort: string }[]> {
  'use cache'
  const text = await readFile(path.join(process.cwd(), 'inhalte/faq.md'), 'utf8')
  return text
    .split(/^## /m)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => {
      const [frage, ...rest] = b.split('\n')
      return { frage: frage.trim(), antwort: rest.join('\n').trim() }
    })
}

/** Hinweisliste der offiziellen Adressen (inhalte/zugelassene-domains.md) */
export async function ladeDomainHinweis(): Promise<{ domain: string; name: string }[]> {
  'use cache'
  const text = await readFile(path.join(process.cwd(), 'inhalte/zugelassene-domains.md'), 'utf8')
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n')
    .map((z) => z.split('|').map((t) => t.trim()))
    .filter(([d, n]) => d && n)
    .map(([domain, name]) => ({ domain, name }))
}

export async function ladeRechtstext(name: 'impressum' | 'datenschutz'): Promise<string> {
  'use cache'
  return readFile(path.join(process.cwd(), 'inhalte/rechtstexte', `${name}.md`), 'utf8')
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((teil, i) =>
    teil.startsWith('**') && teil.endsWith('**') ? <strong key={i}>{teil.slice(2, -2)}</strong> : teil,
  )
}

export function Markdown({ text }: { text: string }) {
  const bloecke = text.replace(/\r\n/g, '\n').trim().split(/\n{2,}/)
  return (
    <div className="flex flex-col gap-4 text-base leading-relaxed">
      {bloecke.map((b, i) => {
        if (b.startsWith('## ')) return <h2 key={i} className="mt-4 font-titel text-3xl uppercase">{b.slice(3)}</h2>
        if (b.startsWith('> ')) return <p key={i} className="border-2 border-dashed border-black bg-white p-3">{inline(b.slice(2))}</p>
        if (b.split('\n').every((z) => z.startsWith('- '))) {
          return (
            <ul key={i} className="list-disc pl-6">
              {b.split('\n').map((z, j) => <li key={j}>{inline(z.slice(2))}</li>)}
            </ul>
          )
        }
        return (
          <p key={i}>
            {b.split('\n').map((z, j) => (
              <span key={j}>{j > 0 && <br />}{inline(z)}</span>
            ))}
          </p>
        )
      })}
    </div>
  )
}
