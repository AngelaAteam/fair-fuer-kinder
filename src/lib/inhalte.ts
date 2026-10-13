/**
 * Inhalte, die die Initiatorin später im Admin-Bereich pflegt.
 * Rohbau: feste Beispielwerte. Ab Phase 2 kommen sie aus der Datenbank.
 */
export type Einstellungen = {
  /** Leer = auf der Startseite erscheint ein sichtbarer Platzhalter */
  petitionstext: string
  /** Format JJJJ-MM-TT. Leer = Satz auf der Danke-Seite fällt weg, öffentliche Liste bleibt zu */
  ergebnisDatum: string
}

export async function ladeEinstellungen(): Promise<Einstellungen> {
  return { petitionstext: '', ergebnisDatum: '2026-10-20' }
}

export type Stimme = { id: string; name: string; partei: string; satz: string }

export async function ladeFreigegebeneStimmen(): Promise<Stimme[]> {
  return [
    { id: '1', name: 'Erika Musterfrau', partei: 'Beispielpartei', satz: 'meine Mama mich allein großgezogen hat und dafür vom Staat bestraft wurde.' },
    { id: '2', name: 'Max Mustermann', partei: 'Andere Partei', satz: 'jedes fünfte Kind in einer Ein-Eltern-Familie aufwächst und kein Kind ärmer sein darf, nur weil ein Elternteil fehlt.' },
    { id: '3', name: 'Dr. Lena Beispiel', partei: 'Dritte Partei', satz: 'Fairness bei Steuern nicht vom Trauschein abhängen darf.' },
  ]
}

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
