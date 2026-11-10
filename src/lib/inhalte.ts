import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { db } from './db'
export { datumLang, istVeroeffentlicht } from './datum'

/** Inhalte, die die Initiatorin im Admin-Bereich pflegt */
export type Einstellungen = {
  /** Leer = auf der Startseite erscheint ein sichtbarer Platzhalter */
  petitionstext: string
  /** JJJJ-MM-TT. Leer = Satz auf der Danke-Seite fällt weg, öffentliche Liste bleibt zu */
  ergebnisDatum: string
}

// Zwischengespeichert: Bei vielen Besuchen (oder einem Angriff) fragt nicht jeder Aufruf die Datenbank.
export async function ladeEinstellungen(): Promise<Einstellungen> {
  'use cache'
  cacheTag('einstellungen')
  cacheLife('minutes')
  const { data, error } = await db().from('einstellungen').select('petitionstext, ergebnis_datum').eq('id', 1).single()
  if (error) throw new Error('Einstellungen nicht lesbar')
  return { petitionstext: data.petitionstext ?? '', ergebnisDatum: data.ergebnis_datum ?? '' }
}

export type Stimme = { id: string; name: string; partei: string; satz: string | null }

export async function ladeFreigegebeneStimmen(): Promise<Stimme[]> {
  'use cache'
  cacheTag('stimmen')
  cacheLife('minutes')
  const { data, error } = await db().rpc('oeffentliche_stimmen')
  if (error) throw new Error('Stimmen nicht lesbar')
  return data as Stimme[]
}

export type Zaehler = { gesamt: number; parteien: { partei: string; anzahl: number }[] }

/** Nur Zahlen der freigegebenen Einträge, keine Namen — darf schon vor dem Ergebnis-Datum öffentlich sein */
export async function ladeZaehler(): Promise<Zaehler> {
  'use cache'
  cacheTag('stimmen')
  cacheLife('minutes')
  const { data, error } = await db().rpc('stimmen_zaehlen')
  if (error) throw new Error('Zähler nicht lesbar')
  const parteien = (data ?? []) as { partei: string; anzahl: number }[]
  return { gesamt: parteien.reduce((s, p) => s + p.anzahl, 0), parteien }
}
