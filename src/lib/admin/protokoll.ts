import 'server-only'
import { db } from '../db'

/**
 * Wer hat wann was im Admin getan? Nachvollziehbar, falls ein Eintrag bestritten wird.
 * Keine Adressen von Teilnehmenden — höchstens die Domain.
 */
export async function protokolliere(admin: string, aktion: string, ziel?: string | null, details?: Record<string, unknown>) {
  const { error } = await db().from('admin_protokoll').insert({ admin, aktion, ziel: ziel ?? null, details: details ?? null })
  if (error) console.error('[protokoll] nicht gespeichert:', error.code)
}

export const domain = (email: string | null | undefined) => (email ? email.split('@').pop()?.toLowerCase() ?? '' : '')
