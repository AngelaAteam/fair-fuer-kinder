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

export function bestaetigungsMail(name: string, satz: string, link: string): Mail {
  const zitat = `„Ich, ${name}, bin für finanzielle Gerechtigkeit, weil ${satz}“`
  return {
    betreff: 'Bitte bestätigen Sie Ihren Eintrag',
    text:
      `Guten Tag ${name},\n\n` +
      'danke, dass Sie mitmachen. Sie haben eingetragen:\n\n' +
      `${zitat}\n\n` +
      'Bitte bestätigen Sie Ihren Eintrag mit diesem Link (48 Stunden gültig):\n\n' +
      `${link}\n\n` +
      'Ohne Bestätigung wird der Eintrag nach drei Tagen gelöscht. Wenn Sie das nicht waren, ignorieren Sie diese Mail bitte einfach.\n\nFair für Kinder',
    html: html([
      `Guten Tag ${maskieren(name)},`,
      'danke, dass Sie mitmachen. Sie haben eingetragen:',
      `<strong>${maskieren(zitat)}</strong>`,
      'Bitte bestätigen Sie Ihren Eintrag (der Link ist 48 Stunden gültig):',
      knopf(link, 'Eintrag bestätigen'),
      'Ohne Bestätigung wird der Eintrag nach drei Tagen gelöscht. Wenn Sie das nicht waren, ignorieren Sie diese Mail bitte einfach.',
      'Fair für Kinder',
    ]),
  }
}

export function eingangsMail(name: string, satz: string, rueckzugLink: string): Mail {
  const zitat = `„Ich, ${name}, bin für finanzielle Gerechtigkeit, weil ${satz}“`
  return {
    betreff: 'Danke, das ist stark',
    text:
      `Guten Tag ${name},\n\n` +
      'danke für Ihren Satz:\n\n' +
      `${zitat}\n\n` +
      'Wir veröffentlichen ihn nach unserer Prüfung zusammen mit allen anderen Stimmen, mit Ihrem Namen und Ihrer Partei.\n\n' +
      `Sie möchten Ihren Eintrag zurückziehen? Dann klicken Sie hier:\n${rueckzugLink}\n\nFair für Kinder`,
    html: html([
      `Guten Tag ${maskieren(name)},`,
      'danke für Ihren Satz:',
      `<strong>${maskieren(zitat)}</strong>`,
      'Wir veröffentlichen ihn nach unserer Prüfung zusammen mit allen anderen Stimmen, mit Ihrem Namen und Ihrer Partei.',
      `Sie möchten Ihren Eintrag zurückziehen? <a href="${maskieren(rueckzugLink)}">Eintrag zurückziehen</a>`,
      'Fair für Kinder',
    ]),
  }
}

/**
 * Vorlage für die Einladung an Abgeordnete — zum Kopieren in den eigenen Versand (Newsletter, Mail).
 * Kein Code: Mitmachen kann, wer den Link hat; geprüft wird vor der Veröffentlichung.
 */
export function einladungsText(link: string, absender: string): { betreff: string; text: string } {
  return {
    betreff: 'Einladung: finanzielle Gerechtigkeit für Alleinerziehende-Familien',
    text:
      'Sehr geehrte Damen und Herren Abgeordnete,\n\n' +
      'die Initiative Fair für Kinder setzt sich für finanzielle Gerechtigkeit für Alleinerziehende-Familien ein. ' +
      'Wir laden Sie ein, sich öffentlich mit einem Satz dafür starkzumachen.\n\n' +
      `So geht es:\n1. Öffnen Sie ${link}\n` +
      '2. Tragen Sie Ihren Namen, Ihre Partei und Ihre offizielle E-Mail-Adresse (@bundestag.de) ein.\n' +
      '3. Vervollständigen Sie den Satz: „Ich, …, bin für finanzielle Gerechtigkeit, weil …“\n' +
      '4. Bestätigen Sie den Link, den wir Ihnen per Mail schicken.\n\n' +
      'Ihr Büro kann das auch für Sie übernehmen. Bitte nutzen Sie dafür ebenfalls die offizielle Adresse — ' +
      'nur Einträge von offiziellen Adressen werden veröffentlicht.\n\n' +
      `Mit freundlichen Grüßen\n${absender}`,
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
