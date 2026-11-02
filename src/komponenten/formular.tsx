'use client'

import { useFormStatus } from 'react-dom'
import type { ComponentProps } from 'react'
import { Knopf } from './ui'

export function Fehler({ text }: { text?: string }) {
  return (
    <div role="alert" aria-live="assertive">
      {text && <p className="border-2 border-black bg-white p-3 font-semibold">{text}</p>}
    </div>
  )
}

/** Sperrt sich während des Absendens, damit niemand doppelt klickt */
export function SendenKnopf({ children, ...rest }: ComponentProps<'button'>) {
  const { pending } = useFormStatus()
  return (
    <Knopf type="submit" disabled={pending} aria-disabled={pending} {...rest}>
      {pending ? 'Einen Moment …' : children}
    </Knopf>
  )
}
