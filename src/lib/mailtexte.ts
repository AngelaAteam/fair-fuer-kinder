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
    betreff: 'Bitte bestätigen Sie Ihre Teilnahme',
    text:
      `Guten Tag ${name},\n\n` +
      'danke, dass Sie mitmachen. Bitte bestätigen Sie Ihre E-Mail-Adresse mit diesem Link:\n\n' +
      `${link}\n\n` +
      'Der Link ist 48 Stunden gültig. Danach können Sie Ihren Satz schreiben.\n\n' +
      'Wenn Sie das nicht waren, ignorieren Sie diese Mail bitte einfach.\n\nFair für Kinder',
    html: html([
      `Guten Tag ${maskieren(name)},`,
      'danke, dass Sie mitmachen. Bitte bestätigen Sie Ihre E-Mail-Adresse:',
      knopf(link, 'Teilnahme bestätigen'),
      'Der Link ist 48 Stunden gültig. Danach können Sie Ihren Satz schreiben.',
      'Wenn Sie das nicht waren, ignorieren Sie diese Mail bitte einfach.',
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
      'Wir prüfen ihn kurz und veröffentlichen ihn dann mit Ihrem Namen und Ihrer Partei.\n\n' +
      `Sie möchten Ihren Eintrag zurückziehen? Dann klicken Sie hier:\n${rueckzugLink}\n\nFair für Kinder`,
    html: html([
      `Guten Tag ${maskieren(name)},`,
      'danke für Ihren Satz:',
      `<strong>${maskieren(zitat)}</strong>`,
      'Wir prüfen ihn kurz und veröffentlichen ihn dann mit Ihrem Namen und Ihrer Partei.',
      `Sie möchten Ihren Eintrag zurückziehen? <a href="${maskieren(rueckzugLink)}">Eintrag zurückziehen</a>`,
      'Fair für Kinder',
    ]),
  }
}

/*
 * Mails an Abgeordnete: förmlich („Sie“), kurz, ohne Bilder und ohne Klick-Zähler —
 * so landen sie seltener im Spamfilter.
 */
type EinladungsMail = { name: string; link: string; absender: string; domains: string[] }

function adressHinweis(domains: string[]): string {
  return domains.length === 1 ? `Ihre Adresse @${domains[0]}` : `eine Adresse von ${domains.map((d) => '@' + d).join(' oder ')}`
}

export function einladungsMail({ name, link, absender, domains }: EinladungsMail): Mail {
  return {
    betreff: 'Ihre Einladung: finanzielle Gerechtigkeit für Alleinerziehende',
    text:
      `Guten Tag ${name},\n\n` +
      'die Initiative Fair für Kinder setzt sich für finanzielle Gerechtigkeit für Alleinerziehende-Familien ein. ' +
      'Wir laden Sie ein, sich öffentlich mit einem Satz dafür starkzumachen.\n\n' +
      `So geht es:\n1. Öffnen Sie ${link}\n2. Wählen Sie Ihren Namen und geben Sie ${adressHinweis(domains)} an.\n` +
      '3. Bestätigen Sie den Link, den wir Ihnen schicken.\n' +
      `4. Vervollständigen Sie den Satz: „Ich, ${name}, bin für finanzielle Gerechtigkeit, weil …“\n\n` +
      'Ihr Büro kann das auch für Sie übernehmen. Fragen? Antworten Sie einfach auf diese Mail.\n\n' +
      `Mit freundlichen Grüßen\n${absender}`,
    html: html([
      `Guten Tag ${maskieren(name)},`,
      'die Initiative Fair für Kinder setzt sich für finanzielle Gerechtigkeit für Alleinerziehende-Familien ein. Wir laden Sie ein, sich öffentlich mit einem Satz dafür starkzumachen.',
      knopf(link, 'Jetzt mitmachen'),
      `Sie wählen Ihren Namen, geben ${maskieren(adressHinweis(domains))} an, bestätigen den Link aus unserer Mail und vervollständigen den Satz: „Ich, ${maskieren(name)}, bin für finanzielle Gerechtigkeit, weil …“`,
      'Ihr Büro kann das auch für Sie übernehmen. Fragen? Antworten Sie einfach auf diese Mail.',
      `Mit freundlichen Grüßen<br>${maskieren(absender)}`,
    ]),
  }
}

export function erinnerungsMail({ name, link, absender }: EinladungsMail): Mail {
  return {
    betreff: 'Erinnerung: Ihre Stimme für Alleinerziehende-Familien',
    text:
      `Guten Tag ${name},\n\n` +
      'vor einigen Tagen haben wir Sie eingeladen, sich mit einem Satz für finanzielle Gerechtigkeit für Alleinerziehende-Familien starkzumachen. ' +
      'Noch ist Zeit dafür.\n\n' +
      `Hier geht es los: ${link}\n\n` +
      `Mit freundlichen Grüßen\n${absender}`,
    html: html([
      `Guten Tag ${maskieren(name)},`,
      'vor einigen Tagen haben wir Sie eingeladen, sich mit einem Satz für finanzielle Gerechtigkeit für Alleinerziehende-Familien starkzumachen. Noch ist Zeit dafür.',
      knopf(link, 'Jetzt mitmachen'),
      `Mit freundlichen Grüßen<br>${maskieren(absender)}`,
    ]),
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
