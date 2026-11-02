import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'

// Button-Stil von fairfuerkinder.de: eckig, Großbuchstaben, schwarze Schrift auf Magenta (6,6:1)
const knopf =
  'inline-flex min-h-12 items-center justify-center bg-magenta px-6 py-3 font-titel text-2xl uppercase tracking-wide text-black hover:bg-black hover:text-white disabled:cursor-wait disabled:opacity-70'

export function KnopfLink({ className = '', ...rest }: ComponentProps<typeof Link>) {
  return <Link className={`${knopf} ${className}`} {...rest} />
}

export function Knopf({ className = '', ...rest }: ComponentProps<'button'>) {
  return <button className={`${knopf} w-full ${className}`} {...rest} />
}

export function Titel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h1 className={`font-titel text-5xl uppercase leading-[0.95] hyphens-manual [overflow-wrap:break-word] ${className}`}>{children}</h1>
}

export function Seite({ children, farbe = 'weiss' }: { children: ReactNode; farbe?: 'weiss' | 'gruen' }) {
  return (
    <div className={`flex flex-1 flex-col ${farbe === 'gruen' ? 'bg-gruen' : ''}`}>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">{children}</div>
    </div>
  )
}

export function Feld({
  label,
  hinweis,
  id,
  ...rest
}: { label: string; hinweis?: string; id: string } & ComponentProps<'input'>) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">{label}</label>
      <input
        id={id}
        name={id}
        aria-describedby={hinweis ? `${id}-hinweis` : undefined}
        className="min-h-12 border-2 border-black bg-white px-3 text-lg"
        {...rest}
      />
      {hinweis && <p id={`${id}-hinweis`} className="text-sm">{hinweis}</p>}
    </div>
  )
}

// Hinweis nur für die Vorschau / den Testbetrieb
export function RohbauHinweis({ children }: { children: ReactNode }) {
  return <p className="border-2 border-dashed border-black bg-white p-3 text-sm">Vorschau: {children}</p>
}

// Kleinere Knöpfe für den Admin-Bereich
export const kleinKnopf =
  'inline-flex min-h-10 items-center justify-center border-2 border-black bg-white px-3 text-sm font-semibold hover:bg-black hover:text-white disabled:cursor-wait disabled:opacity-60'
export const kleinKnopfHaupt =
  'inline-flex min-h-10 items-center justify-center border-2 border-black bg-magenta px-3 text-sm font-semibold text-black hover:bg-black hover:text-white disabled:cursor-wait disabled:opacity-60'

export function Hinweis({ ok, fehler }: { ok?: string; fehler?: string }) {
  return (
    <div role="status" aria-live="polite">
      {ok && <p className="border-2 border-black bg-gruen p-3 font-semibold">{ok}</p>}
      {fehler && <p className="border-2 border-black bg-white p-3 font-semibold">{fehler}</p>}
    </div>
  )
}
