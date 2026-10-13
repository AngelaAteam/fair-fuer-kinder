/** „2026-10-20“ → „20. Oktober 2026“ */
export function datumLang(iso: string): string {
  const [j, m, t] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' }).format(
    new Date(Date.UTC(j, m - 1, t, 12)),
  )
}

/** Ist das Ergebnis-Datum (Berliner Zeit) erreicht? */
export function istVeroeffentlicht(ergebnisDatum: string, jetzt = new Date()): boolean {
  if (!ergebnisDatum) return false
  const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(jetzt) // JJJJ-MM-TT
  return heute >= ergebnisDatum
}
