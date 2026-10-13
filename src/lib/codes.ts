import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto'

/**
 * Einladungscodes: 8 Zeichen, gut abtippbar (ohne 0, O, 1, I).
 * 32 Zeichen hoch 8 Stellen = rund 1,1 Billionen mögliche Codes.
 * Gespeichert wird nur der Fingerabdruck (HMAC mit Geheimnis vom Server):
 * Selbst wer die Datenbank kopiert, kann daraus keine Codes zurückrechnen.
 */
export const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export const CODE_LAENGE = 8

/** Kryptografisch sicherer Zufall (randomInt ist gleichverteilt, ohne Verzerrung) */
export function neuerCode(): string {
  let code = ''
  for (let i = 0; i < CODE_LAENGE; i++) code += ALPHABET[randomInt(ALPHABET.length)]
  return code
}

/** Nimmt „k7mx 4prh“ oder „K7MX-4PRH“ an. Liefert null, wenn es kein gültiger Code sein kann. */
export function codeNormalisieren(eingabe: string): string | null {
  const code = eingabe.toUpperCase().replace(/[\s-]/g, '')
  return code.length === CODE_LAENGE && [...code].every((z) => ALPHABET.includes(z)) ? code : null
}

/** Zum Anzeigen in Mails: „K7MX-4PRH“ */
export function codeAnzeigen(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`
}

export function codeHash(code: string, geheimnis: string): string {
  if (!geheimnis || geheimnis.length < 32) throw new Error('CODE_GEHEIMNIS fehlt oder ist zu kurz')
  return createHmac('sha256', geheimnis).update(code).digest('hex')
}

/** Einmal-Schlüssel für Mail-Links und Sitzungen (256 Bit Zufall) */
export function neuesToken(): string {
  return randomBytes(32).toString('base64url')
}

/** Tokens sind lang und zufällig genug, dafür reicht ein einfacher Fingerabdruck */
export function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function istToken(wert: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(wert)
}
