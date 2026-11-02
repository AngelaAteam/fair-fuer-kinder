/**
 * Liest die Listen aus dem Google Sheet (als CSV veröffentlicht). Versteht Komma, Semikolon
 * und Tab, Anführungszeichen, Umlaute und die unsichtbare BOM am Dateianfang.
 * Spalten werden am Namen erkannt, die Reihenfolge ist egal.
 */
import { domainNormalisieren } from './adresse.ts'
import { email as emailPruefen, text } from './eingaben.ts'

export function zerlegen(inhalt: string): string[][] {
  const ohneBom = inhalt.replace(/^\uFEFF/, '')
  const kopf = ohneBom.split(/\r?\n/, 1)[0] ?? ''
  const trenner = [',', ';', '\t'].sort((a, b) => kopf.split(b).length - kopf.split(a).length)[0]
  const zeilen: string[][] = []
  let zeile: string[] = []
  let feld = ''
  let inZitat = false
  for (let i = 0; i < ohneBom.length; i++) {
    const z = ohneBom[i]
    if (inZitat) {
      if (z === '"' && ohneBom[i + 1] === '"') {
        feld += '"'
        i++
      } else if (z === '"') inZitat = false
      else feld += z
    } else if (z === '"') inZitat = true
    else if (z === trenner) {
      zeile.push(feld)
      feld = ''
    } else if (z === '\n' || z === '\r') {
      if (z === '\r' && ohneBom[i + 1] === '\n') i++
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

/** Tab „Zugelassene Domains“: alle gültigen Domains aus der ersten Spalte (Kopfzeile wird ignoriert) */
export function domainsAusCsv(inhalt: string): string[] {
  const domains = zerlegen(inhalt)
    .map((z) => domainNormalisieren(z[0] ?? ''))
    .filter((d): d is string => d !== null)
  return [...new Set(domains)]
}

export type Abgeordnete = { vorname: string; nachname: string; partei: string; fraktion: string; titel: string; email: string }
export type ListenErgebnis = { zeilen: Abgeordnete[]; fehler: { zeile: number; grund: string }[] }

const SPALTEN: Record<keyof Abgeordnete, RegExp> = {
  vorname: /^vorname$/i,
  nachname: /^nachname$/i,
  partei: /^partei$/i,
  fraktion: /^fraktion$/i,
  titel: /^(titel|akad(emischer)?\.?\s*titel)$/i,
  email: /^(e-?mail|mail|e-?mail-?adresse)$/i,
}

/** Tab „Abgeordnete“: Vorname, Nachname, Partei (Pflicht), Fraktion, Titel, E-Mail (optional) */
export function abgeordneteAusCsv(inhalt: string): ListenErgebnis {
  const [kopf, ...daten] = zerlegen(inhalt)
  if (!kopf) return { zeilen: [], fehler: [{ zeile: 1, grund: 'Die Liste ist leer.' }] }
  const index = Object.fromEntries(
    (Object.keys(SPALTEN) as (keyof Abgeordnete)[]).map((s) => [s, kopf.findIndex((k) => SPALTEN[s].test(k.trim()))]),
  ) as Record<keyof Abgeordnete, number>
  if (index.vorname < 0 || index.nachname < 0 || index.partei < 0) {
    return { zeilen: [], fehler: [{ zeile: 1, grund: 'Die erste Zeile braucht die Spalten „Vorname“, „Nachname“ und „Partei“.' }] }
  }
  const fehler: ListenErgebnis['fehler'] = []
  const zeilen: Abgeordnete[] = []
  const feld = (f: string[], i: number, max: number) => (i >= 0 ? text(f[i], max) ?? '' : '')
  daten.forEach((f, i) => {
    const nr = i + 2
    const vorname = feld(f, index.vorname, 100)
    const nachname = feld(f, index.nachname, 100)
    const partei = feld(f, index.partei, 100)
    if (!vorname || !nachname || !partei) return fehler.push({ zeile: nr, grund: 'Vorname, Nachname oder Partei fehlt' })
    const rohEmail = index.email >= 0 ? (f[index.email] ?? '').trim() : ''
    const email = rohEmail ? emailPruefen(rohEmail) : null
    if (rohEmail && !email) fehler.push({ zeile: nr, grund: `E-Mail-Adresse ungültig bei ${vorname} ${nachname} (ohne Adresse übernommen)` })
    zeilen.push({ vorname, nachname, partei, fraktion: feld(f, index.fraktion, 100), titel: feld(f, index.titel, 50), email: email ?? '' })
  })
  return { zeilen, fehler }
}
