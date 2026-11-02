# Sicherheit und Datenschutz: was die Seite schützt

Stand Phase 4. Den vollständigen Check nach OWASP Top 10 gibt es in Phase 5 als eigene Datei.

## Wer mitmachen darf (seit 02.11.2026: ohne Codes)
- Mitmachen heißt: einen **Namen aus der Abgeordneten-Liste** wählen und eine **E-Mail-Adresse mit zugelassener Domain** (Google Sheet, zurzeit `@bundestag.de`) per Link bestätigen. Name und Partei kommen nur aus der Liste.
- Die Domain wird exakt geprüft (`x@bundestag.de.evil.com`, `x@sub.bundestag.de` und `x@fake-bundestag.de` werden abgewiesen, dafür gibt es Tests).
- **Restrisiko:** Jede Person mit einer @bundestag.de-Adresse (auch Mitarbeitende) kann jeden Namen wählen. Dagegen helfen:
  - jeder Name nur einmal
  - jeder Eintrag geht vor der Veröffentlichung durch die Moderation
  - Adress-Ampel (passt / Büro / passt nicht)
  - „Ablehnen“ gibt den Namen wieder frei
  - Admin-Protokoll
- **Bremsen:**
  - höchstens 10 abgewiesene Anmeldungen pro Besucher in 15 Minuten
  - 3 Bestätigungsmails pro Adresse und 5 pro Name pro Stunde
  - Captcha (Cloudflare Turnstile)
  - Alarm-Mail bei mehr als 30 abgewiesenen Anmeldungen in 10 Minuten
- **Listen aus dem Google Sheet:**
  - nur zwei Tabs sind als CSV veröffentlicht
  - Abgleich alle 15 Minuten über einen geschützten Aufruf (Geheimnis, von außen per nginx gesperrt)
  - leere oder stark geschrumpfte Listen werden nicht übernommen
  - fällt Google aus, gilt der letzte Stand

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
