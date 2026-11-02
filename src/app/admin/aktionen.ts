'use server'

import { updateTag } from 'next/cache'
import { protokolliere } from '@/lib/admin/protokoll'
import { verlangeAdmin } from '@/lib/admin/zugang'
import { db, rpc } from '@/lib/db'
import * as eingabe from '@/lib/eingaben'
import { freigabenAusSheet, loeschenImSheet, sheetNachziehen, sheetTesten } from '@/lib/sheet'

/**
 * Alle Aktionen des Admin-Bereichs. Jede prüft zuerst selbst Login + 2FA (verlangeAdmin) —
 * auch wenn die Seite das schon getan hat, denn Aktionen lassen sich direkt aufrufen.
 * Protokolliert wird nur, WAS passiert ist, nie wer betroffen ist.
 */
export type Meldung = { ok?: string; fehler?: string }

function idPruefen(id: unknown): string {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) throw new Error('Ungültige ID')
  return id
}

// ── Moderation ──

export async function eintragEntscheiden(id: string, entscheidung: 'freigegeben' | 'abgelehnt' | 'eingereicht'): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  if (!['freigegeben', 'abgelehnt', 'eingereicht'].includes(entscheidung)) return { fehler: 'Ungültig.' }
  const { data, error } = await db()
    .from('teilnahmen')
    .update({ status: entscheidung, entschieden_am: entscheidung === 'eingereicht' ? null : new Date().toISOString() })
    .eq('id', idPruefen(id))
    .in('status', ['eingereicht', 'freigegeben', 'abgelehnt'])
    .select('id')
  if (error || !data?.length) return { fehler: 'Eintrag nicht gefunden oder inzwischen gelöscht.' }
  updateTag('stimmen')
  await protokolliere(admin, `eintrag_${entscheidung}`, id)
  return { ok: { freigegeben: 'Freigegeben — jetzt öffentlich.', abgelehnt: 'Abgelehnt.', eingereicht: 'Zurück in die Warteschlange.' }[entscheidung] }
}

export async function eintragBearbeiten(id: string, satz: string): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const neu = eingabe.text(satz, eingabe.SATZ_MAX)
  if (!neu) return { fehler: `Der Satz braucht 1 bis ${eingabe.SATZ_MAX} Zeichen.` }
  const { data: vorher } = await db().from('teilnahmen').select('satz').eq('id', idPruefen(id)).single()
  const { data } = await db()
    .from('teilnahmen')
    .update({ satz: neu })
    .eq('id', idPruefen(id))
    .in('status', ['eingereicht', 'freigegeben', 'abgelehnt'])
    .select('id')
  if (!data?.length) return { fehler: 'Eintrag nicht gefunden oder inzwischen gelöscht.' }
  updateTag('stimmen')
  await protokolliere(admin, 'eintrag_korrigiert', id, { vorher: vorher?.satz ?? null, nachher: neu })
  return { ok: 'Gespeichert. Der Original-Satz bleibt im Hintergrund gespeichert.' }
}

// ── Google Sheet ──

export async function freigabenUebernehmen(): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  try {
    const r = await freigabenAusSheet()
    updateTag('stimmen')
    await protokolliere(admin, 'freigaben_aus_sheet', null, r)
    return { ok: `Aus dem Sheet übernommen: ${r.freigegeben} neu freigegeben, ${r.abgelehnt} abgelehnt (${r.gelesen} Zeilen mit ja/nein).` }
  } catch (e) {
    return { fehler: `Das Sheet war nicht erreichbar: ${(e as Error).message}` }
  }
}

export async function sheetNachtragen(): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  try {
    await sheetTesten()
  } catch (e) {
    return { fehler: `Das Sheet war nicht erreichbar: ${(e as Error).message}` }
  }
  const r = await sheetNachziehen()
  await protokolliere(admin, 'sheet_nachtragen', null, r)
  const text = `${r.eingetragen} Registrierungen, ${r.zitate} Zitate und ${r.geloescht} Löschungen übertragen`
  return r.offen ? { fehler: `${text}, ${r.offen} noch offen — bitte später erneut versuchen.` } : { ok: `Sheet ist aktuell (${text}).` }
}

/** Löschen auf Wunsch der Person (DSGVO): Name, Partei, Adresse, Zitat sofort weg — auch im Sheet */
export async function eintragLoeschen(id: string): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const geloescht = await rpc<boolean>('eintrag_loeschen', { p_id: idPruefen(id) })
  if (!geloescht) return { fehler: 'Eintrag nicht gefunden oder schon gelöscht.' }
  updateTag('stimmen')
  await protokolliere(admin, 'eintrag_geloescht', id)
  const imSheet = await loeschenImSheet(id)
  return { ok: imSheet ? 'Gelöscht — auch im Google Sheet.' : 'Gelöscht. Im Google Sheet wird die Zeile beim nächsten Abgleich geleert.' }
}

// ── Inhalte ──

export async function einstellungenSpeichern(_: Meldung, form: FormData): Promise<Meldung> {
  const { email: admin } = await verlangeAdmin()
  const roh = String(form.get('petitionstext') ?? '')
  if (roh.length > 5000) return { fehler: 'Der Petitionstext darf höchstens 5.000 Zeichen haben.' }
  // Absätze bleiben erhalten, nur Steuerzeichen fliegen raus
  const petitionstext = roh.normalize('NFC').replace(/\r\n/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim()
  const datum = String(form.get('ergebnis_datum') ?? '').trim()
  if (datum && !/^\d{4}-\d{2}-\d{2}$/.test(datum)) return { fehler: 'Bitte ein gültiges Datum wählen.' }
  const { error } = await db().from('einstellungen').update({ petitionstext, ergebnis_datum: datum || null }).eq('id', 1)
  if (error) return { fehler: 'Speichern fehlgeschlagen.' }
  updateTag('einstellungen')
  await protokolliere(admin, 'einstellungen', null, { ergebnis_datum: datum || null, petitionstext_zeichen: petitionstext.length })
  return { ok: 'Gespeichert. Die Seite zeigt die Änderung sofort.' }
}
