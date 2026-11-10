# Sicherheit und Datenschutz: was die Seite schützt

Stand Phase 4. Den vollständigen Check nach OWASP Top 10 gibt es in Phase 5 als eigene Datei.

## Wer mitmachen darf (seit 02.11.2026: offen, Prüfung vor Veröffentlichung)
- Der Link geht nur an Abgeordnete und ihre Büros. Registrieren kann sich jede Person mit dem Link: Name, Partei (Auswahl), E-Mail, Einwilligung. Danach optional ein Zitat (nur aus demselben Browser, einmal, binnen 1 Stunde: HttpOnly-Cookie mit 256-Bit-Schlüssel). Auf Angelas Wunsch gibt es **kein Double-Opt-in**; stattdessen bekommt die angegebene Adresse eine Dankes-Mail mit „Nicht Sie? Antworten Sie, wir löschen.“ So merkt eine Abgeordnete, wenn jemand ihre Adresse benutzt.
- **Geprüft wird im Google Sheet, vor der Veröffentlichung:** Formeln zeigen „Domain offiziell?“ (Tab „Zugelassene Domains“) und „Name auf Liste?“ (Tab „Abgeordnete“). Veröffentlicht wird nur, was dort mit „Freigeben: ja“ übernommen wurde, und erst ab dem Ergebnis-Datum.
- **Restrisiko (bewusst getragen):** Jemand registriert sich unter fremdem Namen und mit fremder @bundestag.de-Adresse. Die Domain-Prüfung sagt dann „ja“. Dagegen helfen: die Dankes-Mail an die echte Adresse, die Prüfung jedes Eintrags vor der Veröffentlichung, „Löschen“ im Admin und das Admin-Protokoll.
- **Bremsen:**
  - Captcha (Cloudflare Turnstile)
  - höchstens 30 Einträge pro Besucher in 15 Minuten (großzügig, weil sich Bundestagsbüros vermutlich eine Adresse teilen)
  - höchstens 3 Registrierungen pro Adresse und Stunde (Dankes-Mails)
  - Alarm-Mail bei mehr als 60 Einträgen in 10 Minuten (Spam-Welle)
- **Google Sheet:** Die Seite hat keinen Zugang zum Google-Konto. Sie kann über ein Apps Script („Briefkasten“, `betrieb/google-apps-script.js`) nur:
  - Einträge einwerfen
  - Rückzüge melden
  - die Spalte „Freigeben“ abholen

  Das geht nur mit einem 256-Bit-Geheimnis. Eingaben schreibt das Skript immer als Text, Formeln lassen sich nicht einschleusen. Was nicht ankommt, trägt ein Timer alle 15 Minuten nach (geschützter Aufruf, von außen per nginx gesperrt).

## Gegen eingeschleusten Code (XSS)
- React gibt alles, was Menschen eingeben, nur als Text aus. Es gibt kein `dangerouslySetInnerHTML`. Getestet mit einem `<script>` im Satz.
- Mails maskieren alle Eingaben (`maskieren()` in `src/lib/mailtexte.ts`, mit Test).
- Rechtstexte werden mit einem eigenen Mini-Renderer ohne HTML dargestellt.
- **Content-Security-Policy:** nur eigene Skripte plus Cloudflare-Captcha, keine fremden Rahmen, Formulare nur an die eigene Seite. `'unsafe-inline'` für Skripte ist bewusst erlaubt. Die Nonce-Variante würde den Zwischenspeicher abschalten, der bei einem Ansturm schützt (`next.config.ts`).

## Gegen gefälschte Anfragen (CSRF)
- Next.js-Server-Actions prüfen, ob die Anfrage von der eigenen Seite kommt (Origin-Prüfung).
- Alle Cookies sind `SameSite=Strict`, `HttpOnly`, `Secure` und `__Host-`. Damit gelten sie nur für genau diese Domain, nicht für `*.ateam.berlin`.
- Der Link aus der Admin-Zugangs-Mail löst nichts beim bloßen Öffnen aus. Erst ein Klick auf einen Knopf wirkt. Spamfilter öffnen Links nämlich automatisch.

## Datenbank
- Alle Abfragen laufen über feste Funktionen oder den Query-Builder mit Parametern. Es wird nirgends SQL aus Text zusammengesetzt.
- Browser-Rollen (`anon`, `authenticated`) dürfen gar nichts: RLS ist an, es gibt keine Regeln, die Rechte sind entzogen. Dafür gibt es einen Test.
- Der Service-Schlüssel wird nur auf dem Server verwendet (`server-only`). Geprüft: Kein Geheimnis steckt in den Browser-Dateien.

## Admin-Bereich
- Doppelt verschlossen: Der Proxy leitet Nicht-Angemeldete um, und jede Seite und jede Aktion prüft selbst noch einmal Login, freigegebene Adresse (`ADMIN_EMAILS`) und 2FA.
- Passwort mit mindestens 12 Zeichen plus TOTP-2FA ist Pflicht. Selbst-Registrierung ist in Supabase abgeschaltet.
- Sperre nach 5 falschen Passwörtern oder 2FA-Codes, dazu ein Alarm.
- `ADMIN_VORSCHAU=1` (Admin ohne Login) wirkt nur mit `next dev`. In jedem echten Build ist es abgeschaltet.

## Security-Header (alle Seiten)
CSP, HSTS (1 Jahr, ohne includeSubDomains, damit die Seite umziehen kann), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy`, COOP/CORP. Ohne `X-Powered-By`. Admin und geheime Links bekommen zusätzlich `no-store` und `noindex`.

## Protokolle
Protokolliert wird nur, *was* passiert ist („Fehlversuch“, „25 Einladungen verschickt“), nie wer betroffen ist. Es gibt keine IP-Adressen im Klartext.
Ausnahme im Testbetrieb: Bei `@example.com`-Adressen steht der Link im Protokoll, damit man ohne echte Mail testen kann. Im Live-Betrieb (`APP_UMGEBUNG=live`) ist das abgeschaltet.

## Datensparsamkeit (DSGVO)
- Nicht bestätigte Einträge (mit Satz und Adresse) werden nach spätestens 3 Tagen gelöscht.
- „Löschen“ im Admin (auf Wunsch der Person) entfernt sofort Name, Partei, Zitat und E-Mail-Adresse, in der Datenbank und im Google Sheet.
- Die Zähler gegen Missbrauch (nur Fingerabdrücke) werden nach 2 Stunden gelöscht (Aufräum-Timer läuft stündlich).
- Einwilligungsnachweis: Zeitpunkt und Textfassung (`einwilligung_version`, Texte in `src/lib/einwilligung.ts`) sowie Zeitpunkt des Zitats (`zitat_am`). Bleibt nach dem Löschen ohne Personenbezug erhalten.
- „Löschen“ leert auch Zitat-Texte im Admin-Protokoll.
- nginx: eigenes Fehlerprotokoll nur mit Stufe `crit`, also ohne Meldungen zu einzelnen Anfragen mit Besucher-IP.
- Es gibt nur technisch notwendige Cookies, kein Tracking und keine Google Fonts.

## Noch offen (Phase 5)
- Echte Turnstile-Schlüssel (im Moment Cloudflare-Testschlüssel).
- nginx: echte Besucher-IP in `x-real-ip` setzen (bei Cloudflare-Proxy aus `CF-Connecting-IP`, nur von Cloudflare-Adressen).
- Täglicher Aufräum-Lauf auf dem Server (`select aufraeumen()`).
- Vollständiger OWASP-Top-10-Check.
- Supabase-Zugangsschlüssel mit Vollzugriff nach dem Aufbau löschen.
