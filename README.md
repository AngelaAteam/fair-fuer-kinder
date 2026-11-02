# Fair für Kinder: Kampagnenseite

Bundestagsabgeordnete (oder ihre Büros) wählen ihren Namen aus der Abgeordneten-Liste, bestätigen eine dienstliche E-Mail-Adresse (zugelassene Domains, z. B. @bundestag.de) und machen sich öffentlich mit einem Satz für finanzielle Gerechtigkeit für Alleinerziehende-Familien stark.

- **Live:** https://delia.ateam.berlin (Admin: `/admin`)
- **Für den Alltag:** [docs/admin-anleitung.md](docs/admin-anleitung.md) (Listen im Google Sheet, Einladungen, Moderation)
- **Sicherheit:** [docs/sicherheit.md](docs/sicherheit.md) und [docs/owasp-review.md](docs/owasp-review.md)

---

## So hängt alles zusammen

```
Besucher ──HTTPS──▶ Cloudflare (DNS, später Schutzschild) ──▶ pinky: nginx ──▶ Dienst „fair-fuer-kinder“ (Next.js, 127.0.0.1:3008)
                                                                                   │
                                                     Supabase (Datenbank + Admin-Login, Irland/EU) ◀─┤
                                                     Google Workspace (Mails von angela@ateam.berlin) ◀─┤
                                                     Cloudflare Turnstile (Captcha-Prüfung) ◀────────┤
                                                     Google Sheet (Domains + Abgeordnete, alle 15 Min.) ◀─┘
```

| Teil | Wo | Wozu |
|---|---|---|
| Code | GitHub `AngelaAteam/fair-fuer-kinder` (privat) | Next.js 16, TypeScript |
| Server | pinky `64.226.91.175`, Nutzer `ffk`, Ordner `/var/www/fair-fuer-kinder` | läuft abgeschottet als systemd-Dienst |
| Zugangsdaten Server | `/etc/fair-fuer-kinder/env` (nur root + ffk lesbar) | nie im Repo |
| Zugangsdaten Mac | `.env.local` (nie im Repo) | Entwickeln, Datenbank-Änderungen |
| Datenbank | Supabase-Projekt `lhusfbvnclztjjjxgyms` | Tabellen und Logik in `supabase/migrations/` |

---

## Alltag: eine neue Version live bringen

1. Auf dem Mac ändern, testen (`npm test`) und zu GitHub hochladen (`git push`).
2. Hat sich die Datenbank geändert (neue Datei in `supabase/migrations/`), auf dem Mac ausführen:
   ```bash
   npm run db:migrieren
   ```
3. Auf dem Server aktualisieren:
   ```bash
   ssh claude@64.226.91.175 'bash /var/www/fair-fuer-kinder/betrieb/aktualisieren.sh'
   ```
   Das holt die neue Version, baut sie und startet neu. Am Ende steht „Startseite: 200“.

**Läuft die Seite?**
```bash
ssh claude@64.226.91.175 'systemctl status fair-fuer-kinder --no-pager | head -5'
```
**Protokoll der letzten 50 Zeilen** (enthält keine personenbezogenen Daten):
```bash
ssh claude@64.226.91.175 'sudo journalctl -u fair-fuer-kinder -n 50 --no-pager'
```

---

## Listen aus dem Google Sheet verbinden

Die Seite liest zwei Tabs des Sheets „Bundestag_Abgeordnete_21WP“. Damit der Server sie lesen kann, ohne Zugang zum Google-Konto zu haben, werden **nur diese zwei Tabs** im Web veröffentlicht. Der Rest des Sheets bleibt privat.

1. Im Sheet: **Datei → Freigeben → Im Web veröffentlichen**.
2. Links „**Zugelassene Domains**“ wählen, rechts „**Kommagetrennte Werte (.csv)**“, dann **Veröffentlichen**. Den Link kopieren.
3. Dasselbe für den Tab „**Abgeordnete**“.
4. Die Links in `/etc/fair-fuer-kinder/env` als `DOMAIN_LISTE_URL=` und `ABGEORDNETE_LISTE_URL=` eintragen, dann `sudo systemctl restart fair-fuer-kinder`.
5. Admin → Texte, Datum & Listen → „Jetzt aus dem Google Sheet laden“.

Unter „Im Web veröffentlichen“ muss **„Automatisch erneut veröffentlichen, wenn Änderungen vorgenommen werden“** angehakt sein (Standard).

---

## Notfall

- **Seite wird angegriffen:** In Cloudflare für `delia` die orange Wolke einschalten (falls noch grau). Unter *Security → Settings* den „Under Attack Mode“ aktivieren. Die Seite bremst Angreifer zusätzlich selbst und schickt eine Alarm-Mail.
- **Seite sofort offline nehmen:**
  ```bash
  ssh claude@64.226.91.175 'sudo systemctl stop fair-fuer-kinder'
  ```
  Wieder an: `start` statt `stop`.
- **Ein Name wurde von jemand Falschem belegt:** Admin → Einträge prüfen → „Ablehnen“. Danach ist der Name wieder frei.
- **Jemand Unbefugtes kommt über eine Domain herein:** Domain im Google Sheet streichen, Admin → Texte, Datum & Listen → „Jetzt aus dem Google Sheet laden“.
- **Admin-Handy mit der 2FA-App verloren:** Supabase-Dashboard → Authentication → Users → Person → „Remove MFA factors“. Danach meldet sich die Person neu an und richtet 2FA neu ein.

---

## Einrichtung von null (zum Nachvollziehen)

So wurde der Server am 13.10.2026 eingerichtet. Alle Dateien liegen in `betrieb/`.

1. **Eigener Nutzer ohne Login, mit Nur-Lese-Schlüssel für GitHub:**
   ```bash
   sudo useradd --system --create-home --home-dir /home/ffk --shell /usr/sbin/nologin ffk
   sudo -u ffk -H ssh-keygen -t ed25519 -N "" -f /home/ffk/.ssh/id_ed25519
   ```
   Den öffentlichen Schlüssel als Deploy-Key (nur lesen) im GitHub-Repo eintragen.
2. **Code holen:**
   ```bash
   sudo mkdir /var/www/fair-fuer-kinder && sudo chown ffk:ffk /var/www/fair-fuer-kinder
   sudo -u ffk -H git clone git@github.com:AngelaAteam/fair-fuer-kinder.git /var/www/fair-fuer-kinder
   ```
3. **Zugangsdaten nach `/etc/fair-fuer-kinder/env`** (Rechte `640 root:ffk`). Die Werte wie in `.env.local` (inkl. `DOMAIN_LISTE_URL`, `ABGEORDNETE_LISTE_URL`, `LISTEN_GEHEIMNIS`), aber:
   - `APP_URL=https://delia.ateam.berlin`
   - **kein** `SUPABASE_ACCESS_TOKEN`
   - `APP_UMGEBUNG=live`, sobald die echten Turnstile-Schlüssel eingetragen sind
4. **Bauen:**
   ```bash
   sudo -u ffk -H bash -c 'set -a; . /etc/fair-fuer-kinder/env; set +a; npm ci && npm run build'
   ```
5. **Dienst, täglicher Aufräum-Lauf und Listen-Abgleich (alle 15 Min.):** die `.service`/`.timer`-Dateien aus `betrieb/` nach `/etc/systemd/system/` kopieren, dann:
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now fair-fuer-kinder fair-fuer-kinder-aufraeumen.timer fair-fuer-kinder-listen.timer
   ```
6. **nginx:**
   - `nginx-ffk-zonen.conf` → `/etc/nginx/conf.d/fair-fuer-kinder-zonen.conf`
   - `nginx-delia.ateam.berlin.conf` → `/etc/nginx/sites-available/delia.ateam.berlin`, verlinkt nach `sites-enabled`
   - `nginx-cloudflare-realip.conf` ist eine Kopie der globalen Datei, die es auf pinky schon gibt.
   - Dann `sudo nginx -t && sudo systemctl reload nginx`.
7. **DNS** (siehe unten), dann das Zertifikat:
   ```bash
   sudo certbot --nginx -d delia.ateam.berlin --redirect
   ```
   Das richtet HTTPS ein und leitet HTTP automatisch auf HTTPS um. Das Zertifikat verlängert sich von selbst.

---

## DNS bei Cloudflare

**Für die Seite:** ein Eintrag Typ `A`, Name `delia`, Wert `64.226.91.175`.

1. Erst **grau („DNS only“)**, damit certbot das Zertifikat holen kann.
2. Wenn HTTPS läuft, darf die Wolke **orange** werden (Cloudflare-Schutzschild). Dann unter *SSL/TLS* den Modus **„Full (strict)“** wählen.
3. Die echte Besucher-IP kommt über `CF-Connecting-IP` an. nginx vertraut ihr nur von Cloudflare-Adressen.

**Für die Mails:** Hier ist nichts zu tun. Alle Mails gehen über Google Workspace von `angela@ateam.berlin`, und dafür ist bei `ateam.berlin` schon alles da:
- **SPF:** `v=spf1 include:_spf.google.com ~all`. Erlaubt Google, für ateam.berlin zu senden. Es darf nur **einen** SPF-Eintrag geben.
- **DKIM:** `google._domainkey`, die Unterschrift von Google.
- **DMARC:** `_dmarc`, `p=none` mit Berichten. Später kann man auf `p=quarantine` erhöhen.

**Kommt später ein Versanddienst wie Brevo dazu** (für den Status „zugestellt“):
- Den **bestehenden** SPF-Eintrag *ergänzen*, nicht ersetzen: `v=spf1 include:_spf.google.com include:spf.brevo.com ~all`
- Die DKIM-Einträge des Dienstes als zusätzliche Zeilen anlegen.

**Absender ändern:** `MAIL_ABSENDER_NAME`, `MAIL_ABSENDER_ADRESSE` und `MAIL_ANTWORT_AN` in `/etc/fair-fuer-kinder/env` anpassen, dann `sudo systemctl restart fair-fuer-kinder`. Die neue Adresse muss im Google-Konto als „Senden als“-Adresse eingerichtet sein. Bei einer anderen Domain braucht diese SPF/DKIM für Google.

---

## Auf eine andere Domain umziehen (z. B. fairfuerkinder.de)

Die Domain steht nirgends im Code, nur in der Umgebungsvariable `APP_URL`. Die Cookies gelten automatisch nur für die Domain, auf der die Seite läuft.

1. **DNS der neuen Domain:** A-Eintrag auf `64.226.91.175`, erst grau.
2. **nginx:** In `betrieb/nginx-delia.ateam.berlin.conf` den `server_name` auf die neue Domain ändern (Datei kopieren, neu benennen).
3. **Zertifikat:** `sudo certbot --nginx -d fairfuerkinder.de --redirect`
4. **Umgebung:** `APP_URL=https://fairfuerkinder.de` in `/etc/fair-fuer-kinder/env`, dann `bash betrieb/aktualisieren.sh`.
5. **Weiterleitung von der alten Adresse:** `delia.ateam.berlin` bekommt nur noch diesen Block (neben dem certbot-Teil):
   ```nginx
   server { server_name delia.ateam.berlin; return 301 https://fairfuerkinder.de$request_uri; }
   ```
6. **Turnstile:** In Cloudflare beim Widget die neue Domain unter „Hostnames“ ergänzen.
7. **Supabase:** Authentication → URL Configuration → Site URL auf die neue Domain.
8. **Admin-Logins:** Alle Admins melden sich einmal neu an, weil Cookies nicht mit umziehen.

---

## Entwickeln auf dem Mac

```bash
npm install
npm run dev
```
Die Seite läuft dann auf http://localhost:3014. Die Vorschau in Claude heißt `fair-dev`.

- `npm test`: Tests (Anmeldung, Domain-Prüfung, Name doppelt belegen, Rate-Limit, Rechte, Listen aus dem Sheet, Adress-Ampel, Mails) in einer Test-Datenbank im Arbeitsspeicher
- `npm run db:migrieren`: neue Dateien aus `supabase/migrations/` in Supabase einspielen
- `npm run personen:test`: drei Test-Abgeordnete anlegen, solange die echte Liste noch nicht verbunden ist (im Live-Betrieb gesperrt; der erste echte Abgleich blendet sie aus)
- Mails an `…@example.com` gehen im Testbetrieb nicht raus, der Link steht im Protokoll.
- `ADMIN_VORSCHAU=1` in `.env.local` öffnet den Admin ohne Login, aber **nur** mit `npm run dev`. Danach wieder entfernen.

**Wichtig:** Lokal und live nutzen dieselbe Datenbank (Supabase erlaubt kostenlos nur zwei Projekte). Vor dem echten Versand an die Abgeordneten werden die Testdaten gelöscht. Danach lokal nur noch vorsichtig testen.

---

## Vor dem echten Versand an die Abgeordneten (Checkliste)

- [ ] Impressum und Datenschutzerklärung ausgefüllt und geprüft (`inhalte/rechtstexte/`)
- [ ] Petitionstext und Ergebnis-Datum im Admin eingetragen
- [ ] Echte Turnstile-Schlüssel eingetragen, `APP_UMGEBUNG=live`
- [ ] Tabs „Zugelassene Domains“ und „Abgeordnete“ im Web veröffentlicht, URLs eingetragen, Abgleich läuft
- [ ] Test-Einträge gelöscht
- [ ] Testversand an 2–3 befreundete Büros erfolgreich
- [ ] Supabase-Zugangsschlüssel mit Vollzugriff gelöscht (Supabase → Account → Access Tokens)
- [ ] Supabase-Backups: Der kostenlose Plan hat **keine** automatischen Backups. Für die Kampagnenzeit „Pro“ (25 $/Monat) empfohlen.
- [ ] Delia als Admin eintragen (`ADMIN_EMAILS` um ihre Adresse ergänzen, Dienst neu starten). Sie meldet sich dann über „Zugang anfordern“ an.
