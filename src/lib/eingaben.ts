/** Prüfen und Säubern von Formular-Eingaben. Gilt immer auf dem Server, egal was der Browser schickt. */

export const SATZ_MAX = 280

/** Steuerzeichen und Zeilenumbrüche raus, Leerraum zusammenfassen */
export function text(wert: unknown, max: number): string | null {
  if (typeof wert !== 'string') return null
  const s = wert
    .normalize('NFC')
    .replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return s.length > 0 && [...s].length <= max ? s : null
}

export function email(wert: unknown): string | null {
  if (typeof wert !== 'string') return null
  const s = wert.trim().toLowerCase()
  return s.length <= 254 && /^[^\s@"<>()\[\],;:\\]+@[^\s@"<>()\[\],;:\\]+\.[a-z]{2,}$/.test(s) ? s : null
}
