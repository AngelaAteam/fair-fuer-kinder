/**
 * Fair für Kinder — „Briefkasten“ im Google Sheet.
 *
 * Die Kampagnenseite schickt jede Registrierung hierher; das Skript schreibt sie in den Tab
 * „Unterstützer“ und prüft per Formel, ob die Domain offiziell ist und der Name auf der Abgeordneten-Liste
 * steht. Ein freiwilliges Zitat wird nachgetragen. In der Spalte „Freigeben“ trägst du ja/nein ein;
 * die Seite holt das am Prüftag ab.
 *
 * Einrichtung (siehe README, Abschnitt „Google Sheet verbinden“):
 *  1. Im Sheet: Erweiterungen → Apps Script → diesen Text einfügen → Speichern
 *  2. Projekteinstellungen (Zahnrad) → Skripteigenschaften → GEHEIMNIS = (Wert von Claude/README)
 *  3. Bereitstellen → Neue Bereitstellung → Web-App → Ausführen als: Ich · Zugriff: Jeder → Bereitstellen
 *  4. Die Web-App-URL in die Server-Einstellung SHEET_WEBHOOK_URL eintragen
 */
const TAB = 'Unterstützer'
const KOPF = ['ID', 'Eingang', 'Name', 'Partei', 'E-Mail', 'Zitat', 'Domain offiziell?', 'Name auf Liste?', 'Freigeben (ja/nein)', 'Status']
const SPALTE = { id: 1, zitat: 6, freigeben: 9, status: 10 }

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Google ruft doPost auf
function doPost(e) {
  const sperre = LockService.getScriptLock()
  sperre.waitLock(20000)
  try {
    const anfrage = JSON.parse(e.postData.contents)
    const geheimnis = PropertiesService.getScriptProperties().getProperty('GEHEIMNIS')
    if (!geheimnis || geheimnis.length < 32 || anfrage.geheimnis !== geheimnis) return antwort({ ok: false, fehler: 'nicht erlaubt' })
    const blatt = tabHolen()
    if (anfrage.aktion === 'eintragen') return antwort(eintragen(blatt, anfrage.eintrag))
    if (anfrage.aktion === 'zitat') return antwort(zitat(blatt, anfrage.id, anfrage.zitat))
    if (anfrage.aktion === 'loeschen') return antwort(loeschen(blatt, anfrage.id))
    if (anfrage.aktion === 'freigaben') return antwort(freigaben(blatt))
    if (anfrage.aktion === 'test') return antwort({ ok: true, tab: TAB })
    return antwort({ ok: false, fehler: 'unbekannte Aktion' })
  } catch (fehler) {
    return antwort({ ok: false, fehler: String(fehler) })
  } finally {
    sperre.releaseLock()
  }
}

function antwort(daten) {
  return ContentService.createTextOutput(JSON.stringify(daten)).setMimeType(ContentService.MimeType.JSON)
}

function tabHolen() {
  const mappe = SpreadsheetApp.getActive()
  let blatt = mappe.getSheetByName(TAB)
  if (!blatt) blatt = mappe.insertSheet(TAB)
  if (blatt.getLastRow() === 0) {
    blatt.appendRow(KOPF)
    blatt.setFrozenRows(1)
    blatt.getRange(1, 1, 1, KOPF.length).setFontWeight('bold').setBackground('#1f3864').setFontColor('#ffffff')
    blatt.setColumnWidth(6, 420)
  }
  return blatt
}

function zeileVon(blatt, id) {
  const letzte = blatt.getLastRow()
  if (letzte < 2) return 0
  const ids = blatt.getRange(2, SPALTE.id, letzte - 1, 1).getValues()
  for (let i = 0; i < ids.length; i++) if (ids[i][0] === id) return i + 2
  return 0
}

/** Eingaben immer als Text — beginnt etwas mit = + - @, könnte das Sheet es sonst als Formel ausführen */
function alsText(wert) {
  const s = String(wert == null ? '' : wert).slice(0, 2000)
  return /^[=+\-@]/.test(s) ? "'" + s : s
}

function eintragen(blatt, e) {
  if (!e || !/^[0-9a-f-]{36}$/.test(e.id)) return { ok: false, fehler: 'ungültiger Eintrag' }
  if (zeileVon(blatt, e.id)) return { ok: true, schon: true } // doppelt geschickt: nichts tun
  const r = blatt.getLastRow() + 1
  blatt.getRange(r, 1, 1, 6).setValues([[e.id, e.eingang, e.name, e.partei, e.email, e.zitat || ''].map(alsText)])
  // Deutsche Sheets trennen Formel-Argumente mit Semikolon, englische mit Komma
  const t = /^en/.test(SpreadsheetApp.getActive().getSpreadsheetLocale()) ? ',' : ';'
  blatt.getRange(r, 7).setFormula(
    `=IF(E${r}=""${t}""${t}IFERROR(IF(COUNTIF('Zugelassene Domains'!A:A${t}"@"&REGEXEXTRACT(LOWER(E${r})${t}"@([^@]+)$"))>0${t}"ja"${t}"nein")${t}"nein"))`,
  )
  blatt.getRange(r, 8).setFormula(
    `=IF(C${r}=""${t}""${t}IF(SUMPRODUCT((Abgeordnete!$B$2:$B$2000<>"")*ISNUMBER(SEARCH(Abgeordnete!$B$2:$B$2000${t}C${r}))*ISNUMBER(SEARCH(Abgeordnete!$A$2:$A$2000${t}C${r})))>0${t}"ja"${t}"nein"))`,
  )
  blatt.getRange(r, SPALTE.status).setValue('registriert')
  return { ok: true }
}

function zitat(blatt, id, text) {
  const r = zeileVon(blatt, id)
  if (!r) return { ok: false, fehler: 'Zeile nicht gefunden' } // Eintrag kommt erst noch — die Seite versucht es später erneut
  blatt.getRange(r, SPALTE.zitat).setValue(alsText(text))
  return { ok: true }
}

function loeschen(blatt, id) {
  const r = zeileVon(blatt, id)
  if (!r) return { ok: true, schon: true }
  blatt.getRange(r, 2, 1, 7).clearContent() // Eingang bis Prüfspalten: alles Persönliche weg
  blatt.getRange(r, SPALTE.freigeben).clearContent()
  blatt.getRange(r, SPALTE.status).setValue('gelöscht (auf Wunsch)')
  return { ok: true }
}

function freigaben(blatt) {
  const letzte = blatt.getLastRow()
  if (letzte < 2) return { ok: true, freigaben: [] }
  const werte = blatt.getRange(2, 1, letzte - 1, SPALTE.freigeben).getValues()
  const liste = []
  werte.forEach((z) => {
    const id = String(z[0])
    const f = String(z[SPALTE.freigeben - 1]).trim().toLowerCase()
    if (!/^[0-9a-f-]{36}$/.test(id) || !f) return
    if (['ja', 'j', 'x', 'yes', '1', 'true', 'wahr'].indexOf(f) >= 0) liste.push({ id: id, freigeben: true })
    else if (['nein', 'n', 'no', '0', 'false', 'falsch'].indexOf(f) >= 0) liste.push({ id: id, freigeben: false })
  })
  return { ok: true, freigaben: liste }
}
