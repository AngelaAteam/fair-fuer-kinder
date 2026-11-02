import { createHash, randomBytes } from 'node:crypto'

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
