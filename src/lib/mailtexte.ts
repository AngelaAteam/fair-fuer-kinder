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
 * so landen sie seltener im Spamfilter. Der Code steht im Text; der Link füllt ihn
 * zusätzlich vor (hinter dem #, das nie an einen Server geht).
 */
type CodeMail = { name: string; code: string; link: string; absender: string }

function codeBlock(code: string): string {
  return `<p style="font-size:24px;font-family:monospace;letter-spacing:4px;font-weight:bold">${maskieren(code)}</p>`
}

export function einladungsMail({ name, code, link, absender }: CodeMail): Mail {
  return {
    betreff: 'Ihre persönliche Einladung: finanzielle Gerechtigkeit für Alleinerziehende',
    text:
      `Guten Tag ${name},\n\n` +
      'die Initiative Fair für Kinder setzt sich für finanzielle Gerechtigkeit für Alleinerziehende-Familien ein. ' +
      'Wir laden Sie ein, sich öffentlich mit einem Satz dafür starkzumachen.\n\n' +
      `Ihr persönlicher Einladungscode: ${code}\n\n` +
      `So geht es:\n1. Öffnen Sie ${link}\n2. Geben Sie den Code und eine E-Mail-Adresse Ihrer Wahl ein.\n` +
      `3. Vervollständigen Sie den Satz: „Ich, ${name}, bin für finanzielle Gerechtigkeit, weil …“\n\n` +
      'Der Code gilt nur für Sie und lässt sich einmal verwenden. Fragen? Antworten Sie einfach auf diese Mail.\n\n' +
      `Mit freundlichen Grüßen\n${absender}`,
    html: html([
      `Guten Tag ${maskieren(name)},`,
      'die Initiative Fair für Kinder setzt sich für finanzielle Gerechtigkeit für Alleinerziehende-Familien ein. Wir laden Sie ein, sich öffentlich mit einem Satz dafür starkzumachen.',
      `Ihr persönlicher Einladungscode:${codeBlock(code)}`,
      knopf(link, 'Jetzt mitmachen'),
      `Sie geben den Code und eine E-Mail-Adresse Ihrer Wahl ein und vervollständigen den Satz: „Ich, ${maskieren(name)}, bin für finanzielle Gerechtigkeit, weil …“`,
      'Der Code gilt nur für Sie und lässt sich einmal verwenden. Fragen? Antworten Sie einfach auf diese Mail.',
      `Mit freundlichen Grüßen<br>${maskieren(absender)}`,
    ]),
  }
}

export function erinnerungsMail({ name, code, link, absender }: CodeMail): Mail {
  return {
    betreff: 'Erinnerung: Ihre Stimme für Alleinerziehende-Familien',
    text:
      `Guten Tag ${name},\n\n` +
      'vor einigen Tagen haben wir Sie eingeladen, sich mit einem Satz für finanzielle Gerechtigkeit für Alleinerziehende-Familien starkzumachen. ' +
      'Noch ist Zeit dafür.\n\n' +
      `Ihr Einladungscode: ${code}\n(Er ersetzt den Code aus der ersten Mail.)\n\n` +
      `Hier geht es los: ${link}\n\n` +
      `Mit freundlichen Grüßen\n${absender}`,
    html: html([
      `Guten Tag ${maskieren(name)},`,
      'vor einigen Tagen haben wir Sie eingeladen, sich mit einem Satz für finanzielle Gerechtigkeit für Alleinerziehende-Familien starkzumachen. Noch ist Zeit dafür.',
      `Ihr Einladungscode (ersetzt den Code aus der ersten Mail):${codeBlock(code)}`,
      knopf(link, 'Jetzt mitmachen'),
      `Mit freundlichen Grüßen<br>${maskieren(absender)}`,
    ]),
  }
}

export function neuerCodeMail({ name, code, link, absender }: CodeMail): Mail {
  return {
    betreff: 'Ihr neuer Einladungscode',
    text:
      `Guten Tag ${name},\n\n` +
      `hier ist Ihr neuer Einladungscode: ${code}\nFrühere Codes gelten nicht mehr.\n\n` +
      `Hier geht es los: ${link}\n\nMit freundlichen Grüßen\n${absender}`,
    html: html([
      `Guten Tag ${maskieren(name)},`,
      `hier ist Ihr neuer Einladungscode:${codeBlock(code)}Frühere Codes gelten nicht mehr.`,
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
