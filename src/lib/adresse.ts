/**
 * Prüfungen rund um die E-Mail-Adresse. Reine Funktionen, damit sie testbar sind.
 */

/** Domain eines Listeneintrags vereinheitlichen: „@Bundestag.de “ → „bundestag.de“. Ungültiges → null */
export function domainNormalisieren(eintrag: string): string | null {
  const d = eintrag.trim().toLowerCase().replace(/^@/, '')
  return /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d) ? d : null
}

/** Ist die Adresse aus einer zugelassenen Domain? Nur exakt diese Domain, keine Unterdomains. */
export function domainZugelassen(email: string, domains: string[]): boolean {
  const teil = email.toLowerCase().split('@')
  return teil.length === 2 && domains.includes(teil[1])
}

function buchstaben(s: string): string {
  return s
    .toLowerCase()
    .replace(/[„“"'‚‘].*?[“"'‘’]/g, '') // Spitznamen in Anführungszeichen weglassen
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '') // ğ → g, é → e
    .replace(/[^a-z]/g, '')
}

export type Adresscheck = 'passt' | 'buero' | 'anders'

/**
 * Passt die Adresse zur gewählten Person? Für die Ampel in der Moderation.
 *  passt:  vorname.nachname@… (auch mit zweitem Vornamen, Bindestrich, Umlaut-Umschrift)
 *  buero:  Mitarbeiter-Adresse des Bundestags (endet auf .ma01, .ma02 …)
 *  anders: alles andere — Admin prüft besonders genau
 */
export function adresseZuName(email: string, vorname: string, nachname: string): Adresscheck {
  const lokal = email.toLowerCase().split('@')[0] ?? ''
  if (/\.ma\d{1,3}$/.test(lokal)) return 'buero'
  const kompakt = buchstaben(lokal)
  const nach = buchstaben(nachname)
  const vornamen = vorname.split(/[\s-]+/).map(buchstaben).filter(Boolean)
  if (!nach || !kompakt.endsWith(nach)) return 'anders'
  const davor = kompakt.slice(0, kompakt.length - nach.length)
  const moeglich = [vornamen[0], vornamen.join(''), ...vornamen].filter(Boolean)
  return moeglich.includes(davor) ? 'passt' : 'anders'
}
