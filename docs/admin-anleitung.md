# Admin-Anleitung „Fair für Kinder“

Diese Anleitung ist für die Initiatorin und setzt kein Technik-Wissen voraus.
Der Admin-Bereich liegt unter **`/admin`**, also zum Beispiel `https://delia.ateam.berlin/admin`.

---

## 1. Erstes Mal anmelden

1. Öffne `/admin` und klicke auf **„Erstes Mal hier oder Passwort vergessen?“**.
2. Gib deine E-Mail-Adresse ein.
   - Nur freigegebene Adressen bekommen eine Mail.
   - Alle anderen sehen dieselbe Meldung, bekommen aber nichts.
3. Klicke in der Mail auf **„Passwort festlegen“** und danach auf der Seite auf **„Weiter zum Passwort“**.
4. Wähle ein Passwort mit **mindestens 12 Zeichen**, am besten aus deinem Passwort-Manager.
5. Richte die **Zwei-Faktor-Anmeldung** ein:
   - Klicke auf „QR-Code anzeigen“.
   - Scanne ihn mit einer Authenticator-App (1Password, Google Authenticator, Apple Passwörter).
   - Gib den 6-stelligen Code aus der App ein.

Danach meldest du dich immer so an: **E-Mail + Passwort**, dann den **6-stelligen Code aus der App**.

> **Handy verloren?** Dann kommst du nicht mehr hinein. Das ist gewollt. Melde dich bei Angela, sie kann die 2FA zurücksetzen.

---

## 2. So läuft das Mitmachen

1. Ihr verschickt den Link `https://delia.ateam.berlin/mitmachen` an die Abgeordneten und ihre Büros. Eine Vorlage findest du unter **Admin → Texte, Datum & Einladung → Einladung**.
2. Wer den Link hat, **registriert sich** mit Name, Partei (aus einer Auswahl) und E-Mail-Adresse und gibt die Einwilligung. Der Eintrag ist damit sofort gespeichert.
3. Direkt danach erscheint ein Fenster: **„Schön, dass Sie Alleinerziehende unterstützen! Möchten Sie ein Zitat teilen?“** Das ist freiwillig, man kann „Nein, danke“ klicken.
4. Danach kommt die Danke-Seite. Dort kann man **Kolleginnen und Kollegen einladen**, mit einem fertigen Text zum Teilen.
5. Per Mail kommt nur ein kurzes **„Danke, dass Sie Alleinerziehende wertschätzen und unterstützen!“**. Darunter steht klein: „Sie haben sich nicht selbst eingetragen? Dann antworten Sie bitte kurz.“ Bekommst du so eine Antwort, löschst du den Eintrag (Abschnitt 3).
6. **Jede Registrierung steht sofort in deinem Google Sheet**, im Tab **„Unterstützer“**. Ein Zitat wird in derselben Zeile nachgetragen.

Beim Eintragen wird noch nichts geprüft, wir sammeln. Geprüft wird vor der Veröffentlichung, im Sheet.

---

## 3. Prüfen und freigeben: im Google Sheet

Im Tab **„Unterstützer“** steht jede Registrierung in einer Zeile. Zwei Spalten rechnet das Sheet selbst aus:

| Spalte | Bedeutet | Woher |
|---|---|---|
| **Domain offiziell?** | ja = die Adresse endet auf eine Domain aus dem Tab „Zugelassene Domains“ (z. B. @bundestag.de) | Tab „Zugelassene Domains“ |
| **Name auf Liste?** | ja = Vor- und Nachname finden sich im Tab „Abgeordnete“ | Tab „Abgeordnete“ |

**Am Prüftag:**
1. Trag in der Spalte **„Freigeben (ja/nein)“** bei jeder Zeile **ja** oder **nein** ein. Faustregel:
   - Beide Prüfspalten „ja“: normalerweise freigeben.
   - „Domain offiziell?“ nein: Der Eintrag kommt nicht von einer offiziellen Adresse. Lieber nein, oder vorher im Büro nachfragen.
   - „Name auf Liste?“ nein: Oft ist es nur ein Tippfehler. Schau, ob du die Person in der Liste findest.
   - Steht jemand doppelt drin: nur eine Zeile mit ja.
2. Öffne **Admin → Einträge & Freigaben** und klicke auf **„Freigaben aus dem Google Sheet übernehmen“**.
3. Leere Zellen bleiben unentschieden. Du kannst später ändern und noch einmal übernehmen.

Öffentlich wird alles, was freigegeben ist, **ab dem Ergebnis-Datum**: Name und Partei, und das Zitat, falls es eins gibt.

**Zähler:** Schon vorher zeigen Startseite und „Mitmachen“, wie viele Einträge freigegeben sind, aufgeteilt nach Partei, ohne Namen. Der Zähler bewegt sich nur, wenn du freigibst. Steht noch niemand auf „ja“, erscheint er gar nicht.

**Was sonst noch geht:**
- **Löschen auf Wunsch** (etwa wenn jemand auf die Dankes-Mail antwortet): Admin → Einträge & Freigaben → „Löschen“. Name, Partei, Adresse und Zitat sind sofort weg, auch im Sheet.
- **Tippfehler** im Zitat korrigierst du dort auch. Der Original-Satz bleibt gespeichert.
- **Freigeben oder ablehnen** geht auch direkt im Admin. Maßgeblich ist, was zuletzt übernommen wurde.
- **„Noch nicht im Sheet“** (gelber Hinweis): Die Seite versucht es alle 15 Minuten erneut. Sofort geht es mit „Verbindung prüfen und fehlende Einträge nachtragen“.

---

## 4. Wie du den Stand siehst

**Übersicht:**

| Zahl | Bedeutet |
|---|---|
| Offen | registriert, wartet auf deine Prüfung im Sheet |
| Mit Zitat | haben zusätzlich ein Zitat geteilt |
| Freigegeben | wird ab dem Ergebnis-Datum öffentlich gezeigt |
| Abgelehnt | wird nicht veröffentlicht |
| Gelöscht | auf Wunsch gelöscht |

Darunter stehen die **letzten Admin-Aktionen**: wer wann was getan hat.

---

## 5. Texte, Datum & Einladung

- **Petitionstext:** Er erscheint auf der Startseite. Ist das Feld leer, steht dort „Hier steht bald der Petitionstext.“
- **Datum der Ergebnis-Veröffentlichung:**
  - Ab diesem Tag ist die Liste **„Alle Stimmen“** öffentlich.
  - Die Danke-Seite nennt das Datum.
  - Ist das Feld leer, fällt der Satz auf der Danke-Seite weg, und die Liste bleibt verborgen.

Änderungen sind sofort sichtbar.

**Einladung:** Unter „Einladung“ steht ein fertiger Text zum Kopieren mit dem Link und dem Hinweis auf die offizielle Adresse (@bundestag.de). Denselben Text sehen Abgeordnete nach ihrer Registrierung zum Weitergeben an Kolleginnen und Kollegen.
