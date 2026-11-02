/**
 * Texte aller Mails. Reine Funktionen ohne Versand, damit sie testbar sind.
 * Alles, was von Menschen eingegeben wurde, wird für HTML maskiert.
 */
export type Mail = { betreff: string; text: string; html: string }

export function maskieren(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

function html(absaetze: string[]): string {
  return `<!doctype html><html lang="de"><body style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#000">${absaetze
    .map((a) => `<p>${a}</p>`)
    .join('')}</body></html>`
}

function knopf(url: string, beschriftung: string): string {
  const u = maskieren(url)
  return `<a href="${u}" style="display:inline-block;background:#fb00ff;color:#000;padding:12px 20px;text-decoration:none;font-weight:bold">${maskieren(beschriftung)}</a><br><br>Oder diesen Link in den Browser kopieren:<br>${u}`
}

/** Nach der Registrierung — bewusst kurz. Der zweite Satz schützt vor Einträgen unter fremder Adresse. */
export function dankeMail(name: string): Mail {
  return {
    betreff: 'Danke für Ihre Unterstützung',
    text:
      `Guten Tag ${name},\n\n` +
      'danke, dass Sie Alleinerziehende wertschätzen und unterstützen!\n\n' +
      'Sie haben sich nicht selbst eingetragen? Dann antworten Sie bitte kurz auf diese Mail — wir löschen den Eintrag.\n\n' +
      'Fair für Kinder',
    html: html([
      `Guten Tag ${maskieren(name)},`,
      '<strong>danke, dass Sie Alleinerziehende wertschätzen und unterstützen!</strong>',
      '<small>Sie haben sich nicht selbst eingetragen? Dann antworten Sie bitte kurz auf diese Mail — wir löschen den Eintrag.</small>',
      'Fair für Kinder',
    ]),
  }
}

/**
 * Einladung zum Weitergeben — für euren eigenen Versand und für Abgeordnete, die Kolleginnen und
 * Kollegen einladen möchten (Danke-Seite). Kein Code: Mitmachen kann, wer den Link hat.
 */
export function einladungsText(link: string): { betreff: string; text: string } {
  return {
    betreff: 'Machen Sie mit: finanzielle Gerechtigkeit für Alleinerziehende-Familien',
    text:
      'Liebe Kolleginnen und Kollegen,\n\n' +
      'die Initiative Fair für Kinder setzt sich für finanzielle Gerechtigkeit für Alleinerziehende-Familien ein. ' +
      'Ich habe mich schon eingetragen — machen Sie mit?\n\n' +
      `${link}\n\n` +
      'Bitte nutzen Sie Ihre offizielle Adresse (z. B. @bundestag.de). Ihr Büro kann das auch für Sie übernehmen.',
  }
}

export function adminZugangsMail(link: string): Mail {
  return {
    betreff: 'Zugang zum Admin-Bereich',
    text:
      'Hallo,\n\nmit diesem Link legst du dein Passwort für den Admin-Bereich fest:\n\n' +
      `${link}\n\nDer Link ist eine Stunde gültig. Wenn du das nicht angefordert hast, ignoriere diese Mail.`,
    html: html([
      'Hallo,',
      'mit diesem Link legst du dein Passwort für den Admin-Bereich fest:',
      knopf(link, 'Passwort festlegen'),
      'Der Link ist eine Stunde gültig. Wenn du das nicht angefordert hast, ignoriere diese Mail.',
    ]),
  }
}
