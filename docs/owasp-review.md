# Sicherheits-Check nach OWASP Top 10 (2021)

**Stand:** 13.10.2026 · **Prüfgegenstand:** gesamter Code (Commit vor `[AI-assisted] Sicherheits-Check umgesetzt`) plus Server-Einrichtung
**Vorgehen:** unabhängige Prüfung, bei der nur gelesen und nichts verändert wurde, plus eigene Tests: 29 automatische Tests, Browser-Tests, Header-Prüfung, Suche nach Geheimnissen in den Browser-Dateien, `npm audit`.

## Ergebnis je Kategorie

| # | Kategorie | Ergebnis |
|---|---|---|
| A01 | Zugriffskontrolle | ✅ Jede Admin-Aktion und -Seite prüft selbst Login, Adressliste und 2FA. Öffentliche Aktionen wirken nur über Einmal-Schlüssel. Browser-Rollen haben in der Datenbank keine Rechte (getestet). |
| A02 | Kryptografie | ✅ Codes nur als HMAC-SHA256, Tokens mit 256 Bit, Cookies `__Host-`/Secure/HttpOnly/SameSite=Strict, HSTS. |
| A03 | Injection (SQL, XSS, Mail, CSV) | ✅ Kein zusammengesetztes SQL. React gibt alles als Text aus, ohne `dangerouslySetInnerHTML`. Mail-HTML wird maskiert. CSV-Export ist gegen Excel-Formeln abgesichert. |
| A04 | Unsicheres Design | ⚠️ → ✅ Drei Funde (F1, F2, F5), alle behoben |
| A05 | Fehlkonfiguration | ✅ App lauscht nur auf 127.0.0.1, strikte Header, kein `X-Powered-By`, abgeschotteter systemd-Dienst. F3 behoben. |
| A06 | Veraltete Komponenten | ✅ `npm audit`: 0 Lücken |
| A07 | Authentifizierung | ⚠️ → ✅ F4 behoben |
| A08 | Software-/Datenintegrität | ✅ nach F2 (Protokoll, Original-Satz bleibt erhalten) |
| A09 | Protokollierung und Überwachung | ✅ Alarm-Mail bei Angriffen, Admin-Protokoll, keine personenbezogenen Daten in Protokollen, IP-Adressen im nginx-Protokoll gekürzt |
| A10 | SSRF | ✅ Einzige ausgehende Anfrage geht an eine feste Cloudflare-Adresse. `APP_URL` kommt nie aus der Anfrage. |

## Funde und was daraus wurde

| # | Schwere | Fund | Maßnahme |
|---|---|---|---|
| F1 | mittel | Über „Code verloren?“ mit fremder Mail-Adresse hätte ein unbedachter Admin-Klick einem Angreifer den Code einer Abgeordneten geschickt. | Liegt die Adresse weder auf der hinterlegten noch auf `@bundestag.de`, lehnt der Server ab. Senden geht dann nur mit deutlicher Warnung und extra Bestätigung. Wird protokolliert. |
| F2 | mittel | Kein Nachweis, wer Einträge freigegeben oder geändert hat. | Tabelle `admin_protokoll` (wer, wann, was, vorher/nachher). `satz_original` wird nie überschrieben. Anzeige auf der Admin-Übersicht. |
| F3 | mittel | Fehlt die echte Besucher-IP, landen alle in einem Topf, und ein Angreifer könnte alle aussperren. | nginx setzt `X-Real-IP` immer. Die globale Cloudflare-Real-IP-Datei ist dokumentiert (`betrieb/`). Fehlt die IP live, wird gewarnt. Satz-Absenden zählt nur noch Fehlversuche. |
| F4 | niedrig | Passwort ändern ging ohne 2FA. | Ist eine App verbunden, wird erst der 2FA-Code verlangt. |
| F5 | mittel | Doppelklick oder Zeitüberschreitung beim Versand hätte Abgeordneten zwei Codes geschickt. | Jede Person wird vor dem Versand reserviert (`versand_reservieren`). Stapel höchstens 50. nginx wartet bis zu 300 s. |
| F6 | niedrig | Wer einen fremden Code kennt, könnte die echte Bestätigung dauernd verdrängen. | Pro Code höchstens 5 Bestätigungsmails pro Stunde. |
| F7 | niedrig | Speicherfristen unvollständig, volle IP im nginx-Protokoll. | E-Mail-Adresse 30 Tage nach Eingang gelöscht, offene Anfragen nach 60 Tagen, IP im Protokoll gekürzt (`a.b.c.0`). |
| F8 | niedrig | Sehr große Formular-Daten erlaubt (3 MB). | Grenze 256 KB (App) bzw. 512 KB (nginx), CSV höchstens 200 KB. |
| — | niedrig, bewusst offen | Die Anmeldung antwortet bei fremden Adressen minimal schneller (Zeitunterschied). | Nicht behoben: Es betrifft nur die Admin-Adresse, und ein Angreifer bräuchte zusätzlich Passwort **und** 2FA-Handy. |

## Bewusste Entscheidungen

- **CSP mit `'unsafe-inline'` für Skripte:** Die Nonce-Variante würde jede Seite bei jedem Aufruf neu bauen und den Zwischenspeicher abschalten, der bei einem Ansturm schützt. XSS ist zusätzlich durch Reacts Ausgabe als Text abgedeckt, das wurde mit `<script>` im Satz getestet.
- **Codes sind Inhaber-Codes:** Wer den Code hat, kann ihn einlösen. Deshalb wird erst per Klick nach Mail-Bestätigung eingelöst, der Admin moderiert jeden Satz, und jeder Code lässt sich sperren.
- **Eine Datenbank für Test und Betrieb:** Supabase erlaubt kostenlos nur zwei Projekte. Vor dem echten Versand werden die Testdaten gelöscht (Checkliste in der README).

## Offene Punkte vor dem echten Versand

Siehe README → „Vor dem echten Versand an die Abgeordneten“. Sicherheitsrelevant davon:
- echte Turnstile-Schlüssel und `APP_UMGEBUNG=live`
- Supabase-Zugangsschlüssel mit Vollzugriff löschen
- Backups (Supabase Pro)
- Cloudflare-Wolke orange und SSL „Full (strict)“

## Nachtrag 02.11.2026: offene Teilnahme, Prüfung im Google Sheet

Codes und Namensliste sind entfallen. Jede Person mit dem Link trägt sich ein und bestätigt per Mail. Geprüft und freigegeben wird im Google Sheet vor der Veröffentlichung (siehe docs/sicherheit.md).

| # | Bewertung | Thema | Maßnahme |
|---|---|---|---|
| U1 | mittel, bewusst getragen | Eintrag unter fremdem Namen/fremder Adresse (kein Double-Opt-in, Entscheidung Angela) | Dankes-Mail an die angegebene Adresse mit „Nicht Sie? Antworten“, Domain- und Namensprüfung im Sheet, Freigabe jedes Eintrags, Veröffentlichung erst am Ende, Löschen im Admin, Protokoll |
| U2 | niedrig | Spam-Welle / Postfach fluten | Turnstile, 30 Einträge pro Besucher in 15 Min., 3 Mails pro Adresse pro Stunde, Alarm ab 60 Einträgen in 10 Min. |
| U3 | niedrig | Zugriff aufs Google Sheet | kein Google-Zugang auf dem Server. Apps Script nimmt nur drei Aktionen an, nur mit 256-Bit-Geheimnis, schreibt Eingaben als Text (keine Formel-Injection) |
| U4 | niedrig | Nachtrag-Endpunkt von außen anstoßen | Geheimnis (konstante Zeit verglichen), Pfad per nginx von außen gesperrt |
| U5 | niedrig | Personenbezogene Daten im Sheet nach Löschwunsch | „Löschen“ im Admin leert die Zeile im Sheet sofort, bei Ausfall per Timer nachgeholt |
| U7 | niedrig | Fremdes Zitat an einen Eintrag hängen | nur mit dem HttpOnly-/SameSite=Strict-Cookie aus der eigenen Registrierung, einmal, binnen 1 Stunde (getestet) |
| U6 | entfällt | Code-Erraten, Code-Übernahme (F1, F6) | mit den Codes entfernt |
