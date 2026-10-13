# Sicherheit und Datenschutz: was die Seite schützt

Stand Phase 4. Den vollständigen Check nach OWASP Top 10 gibt es in Phase 5 als eigene Datei.

## Gegen das Erraten von Codes
- 8 Zeichen aus 32 → rund 1,1 Billionen Möglichkeiten. Erzeugt werden sie mit kryptografisch sicherem Zufall (`src/lib/codes.ts`).
- In der Datenbank liegt nur ein HMAC-Fingerabdruck mit einem Geheimnis vom Server (`CODE_GEHEIMNIS`). Eine gestohlene Datenbank verrät keine Codes.
- **Sperre nach Fehlversuchen:** höchstens 10 falsche Codes pro Besucher in 15 Minuten. Es zählen nur Fehlversuche, weil sich Bundestagsbüros vermutlich eine Internet-Adresse teilen.
- **Alarm-Mail** an `ALARM_EMAIL`, wenn über alle Besucher hinweg mehr als 30 Fehlversuche in 10 Minuten passieren. Höchstens eine Mail pro Stunde.
- **Captcha (Cloudflare Turnstile)** auf Code-Eingabe, „Code verloren?“, Admin-Anmeldung und „Zugang anfordern“. Meist unsichtbar. Der Server prüft jedes Ergebnis bei Cloudflare.
- Bei falschem, eingelöstem oder gesperrtem Code kommt immer dieselbe Meldung. Das verrät nichts darüber, ob ein Code existiert.

## Gegen eingeschleusten Code (XSS)
- React gibt alles, was Menschen eingeben, nur als Text aus. Es gibt kein `dangerouslySetInnerHTML`. Getestet mit einem `<script>` im Satz.
- Mails maskieren alle Eingaben (`maskieren()` in `src/lib/mailtexte.ts`, mit Test).
- Rechtstexte werden mit einem eigenen Mini-Renderer ohne HTML dargestellt.
- **Content-Security-Policy:** nur eigene Skripte plus Cloudflare-Captcha, keine fremden Rahmen, Formulare nur an die eigene Seite. `'unsafe-inline'` für Skripte ist bewusst erlaubt. Die Nonce-Variante würde den Zwischenspeicher abschalten, der bei einem Ansturm schützt (`next.config.ts`).

## Gegen gefälschte Anfragen (CSRF)
- Next.js-Server-Actions prüfen, ob die Anfrage von der eigenen Seite kommt (Origin-Prüfung).
- Alle Cookies sind `SameSite=Strict`, `HttpOnly`, `Secure` und `__Host-`. Damit gelten sie nur für genau diese Domain, nicht für `*.ateam.berlin`.
- Links aus Mails (Bestätigen, Zurückziehen, Admin-Zugang) lösen nichts beim bloßen Öffnen aus. Erst ein Klick auf einen Knopf wirkt. Spamfilter öffnen Links nämlich automatisch.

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
- Nicht bestätigte Anmeldungen werden nach spätestens 3 Tagen gelöscht.
- Zurückziehen löscht sofort Satz **und** E-Mail-Adresse.
- Erledigte „Code verloren?“-Anfragen werden nach 30 Tagen gelöscht.
- Die Zähler gegen Missbrauch (nur Fingerabdrücke) werden nach 24 Stunden gelöscht.
- Es gibt nur technisch notwendige Cookies, kein Tracking und keine Google Fonts.

## Noch offen (Phase 5)
- Echte Turnstile-Schlüssel (im Moment Cloudflare-Testschlüssel).
- nginx: echte Besucher-IP in `x-real-ip` setzen (bei Cloudflare-Proxy aus `CF-Connecting-IP`, nur von Cloudflare-Adressen).
- Täglicher Aufräum-Lauf auf dem Server (`select aufraeumen()`).
- Vollständiger OWASP-Top-10-Check.
- Supabase-Zugangsschlüssel mit Vollzugriff nach dem Aufbau löschen.
