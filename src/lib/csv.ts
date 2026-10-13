/**
 * Liest die Abgeordneten-Liste. Versteht Excel-Export (Semikolon), Komma und Tab,
 * Anführungszeichen, Umlaute und die unsichtbare BOM am Dateianfang.
 * Spalten werden am Namen erkannt, die Reihenfolge ist egal.
 */
import { email as emailPruefen, text } from './eingaben.ts'

export type Zeile = { name: string; partei: string; email: string | null; wahlkreis: string | null }
export type Ergebnis = { zeilen: Zeile[]; fehler: { zeile: number; grund: string }[] }

function zerlegen(inhalt: string, trenner: string): string[][] {
  const zeilen: string[][] = []
  let zeile: string[] = []
  let feld = ''
  let inZitat = false
  for (let i = 0; i < inhalt.length; i++) {
    const z = inhalt[i]
    if (inZitat) {
      if (z === '"' && inhalt[i + 1] === '"') {
        feld += '"'
        i++
      } else if (z === '"') inZitat = false
      else feld += z
    } else if (z === '"') inZitat = true
    else if (z === trenner) {
      zeile.push(feld)
      feld = ''
    } else if (z === '\n' || z === '\r') {
      if (z === '\r' && inhalt[i + 1] === '\n') i++
      zeile.push(feld)
      zeilen.push(zeile)
      zeile = []
      feld = ''
    } else feld += z
  }
  if (feld || zeile.length) {
    zeile.push(feld)
    zeilen.push(zeile)
  }
  return zeilen.filter((z) => z.some((f) => f.trim()))
}

const SPALTEN: Record<keyof Zeile, RegExp> = {
  name: /^(name|vor-?\s*und\s*nachname|abgeordnete?r?)$/i,
  partei: /^(partei|fraktion|partei\s*\/\s*fraktion)$/i,
  email: /^(e-?mail|mail|e-?mail-?adresse)$/i,
  wahlkreis: /^(wahlkreis|wk)$/i,
}

export function csvLesen(inhalt: string): Ergebnis {
  const ohneBom = inhalt.replace(/^﻿/, '')
  const kopf = ohneBom.split(/\r?\n/, 1)[0] ?? ''
  const trenner = [';', '\t', ','].sort((a, b) => kopf.split(b).length - kopf.split(a).length)[0]
  const [kopfzeile, ...daten] = zerlegen(ohneBom, trenner)
  const fehler: Ergebnis['fehler'] = []
  if (!kopfzeile) return { zeilen: [], fehler: [{ zeile: 1, grund: 'Die Datei ist leer.' }] }

  const index = Object.fromEntries(
    (Object.keys(SPALTEN) as (keyof Zeile)[]).map((s) => [s, kopfzeile.findIndex((k) => SPALTEN[s].test(k.trim()))]),
  ) as Record<keyof Zeile, number>
  if (index.name < 0 || index.partei < 0) {
    return { zeilen: [], fehler: [{ zeile: 1, grund: 'Die erste Zeile braucht mindestens die Spalten „Name“ und „Partei“.' }] }
  }

  const zeilen: Zeile[] = []
  const gesehen = new Set<string>()
  daten.forEach((felder, i) => {
    const nr = i + 2
    const name = text(felder[index.name], 200)
    const partei = text(felder[index.partei], 100)
    const rohEmail = index.email >= 0 ? (felder[index.email] ?? '').trim() : ''
    const email = rohEmail ? emailPruefen(rohEmail) : null
    const wahlkreis = index.wahlkreis >= 0 ? text(felder[index.wahlkreis], 200) : null
    if (!name) return fehler.push({ zeile: nr, grund: 'Name fehlt' })
    if (!partei) return fehler.push({ zeile: nr, grund: `Partei fehlt bei ${name}` })
    if (rohEmail && !email) return fehler.push({ zeile: nr, grund: `E-Mail-Adresse ungültig bei ${name}` })
    if (email && gesehen.has(email)) return fehler.push({ zeile: nr, grund: `E-Mail-Adresse doppelt (${email})` })
    if (email) gesehen.add(email)
    zeilen.push({ name, partei, email, wahlkreis })
  })
  return { zeilen, fehler }
}

/** Für den Brief-Export: Felder sicher in Anführungszeichen, Semikolon für deutsches Excel */
export function csvSchreiben(kopf: string[], zeilen: string[][]): string {
  // Ein führendes = + - @ würde Excel als Formel ausführen (CSV-Injection) — mit ' entschärfen
  const feld = (f: string) => `"${(/^[=+\-@\t\r]/.test(f) ? `'${f}` : f).replace(/"/g, '""')}"`
  return '﻿' + [kopf, ...zeilen].map((z) => z.map(feld).join(';')).join('\r\n') + '\r\n'
}
