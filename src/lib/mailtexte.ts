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

export function bestaetigungsMail(name: string, link: string): Mail {
  return {
    betreff: 'Bitte bestätige deine Teilnahme',
    text:
      `Hallo ${name},\n\n` +
      'danke, dass du mitmachst. Bitte bestätige deine E-Mail-Adresse mit diesem Link:\n\n' +
      `${link}\n\n` +
      'Der Link ist 48 Stunden gültig. Danach kannst du deinen Satz schreiben.\n\n' +
      'Wenn du das nicht warst, ignoriere diese Mail einfach.\n\nFair für Kinder',
    html: html([
      `Hallo ${maskieren(name)},`,
      'danke, dass du mitmachst. Bitte bestätige deine E-Mail-Adresse:',
      knopf(link, 'Teilnahme bestätigen'),
      'Der Link ist 48 Stunden gültig. Danach kannst du deinen Satz schreiben.',
      'Wenn du das nicht warst, ignoriere diese Mail einfach.',
      'Fair für Kinder',
    ]),
  }
}

export function eingangsMail(name: string, satz: string, rueckzugLink: string): Mail {
  const zitat = `„Ich, ${name}, bin für finanzielle Gerechtigkeit, weil ${satz}“`
  return {
    betreff: 'Danke, das ist stark',
    text:
      `Hallo ${name},\n\n` +
      'danke für deinen Satz:\n\n' +
      `${zitat}\n\n` +
      'Wir prüfen ihn kurz und veröffentlichen ihn dann mit deinem Namen und deiner Partei.\n\n' +
      `Du möchtest deinen Eintrag zurückziehen? Dann klicke hier:\n${rueckzugLink}\n\nFair für Kinder`,
    html: html([
      `Hallo ${maskieren(name)},`,
      'danke für deinen Satz:',
      `<strong>${maskieren(zitat)}</strong>`,
      'Wir prüfen ihn kurz und veröffentlichen ihn dann mit deinem Namen und deiner Partei.',
      `Du möchtest deinen Eintrag zurückziehen? <a href="${maskieren(rueckzugLink)}">Eintrag zurückziehen</a>`,
      'Fair für Kinder',
    ]),
  }
}
