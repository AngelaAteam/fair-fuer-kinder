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
2. Wer den Link hat, trägt ein:
   - Name
   - Partei (aus einer Auswahl)
   - E-Mail-Adresse
   - den Satz „Ich, …, bin für finanzielle Gerechtigkeit, weil …“
3. Es kommt eine Mail mit einem Bestätigungslink. **Erst der Klick darauf zählt.** Unbestätigte Einträge werden nach 3 Tagen gelöscht.
4. **Jeder bestätigte Eintrag steht sofort in deinem Google Sheet**, im Tab **„Einträge“**.
5. Beim Eintragen wird noch nichts geprüft, wir sammeln. Geprüft wird vor der Veröffentlichung, im Sheet (Abschnitt 3).

---

## 3. Prüfen und freigeben: im Google Sheet

Im Tab **„Einträge“** steht jeder bestätigte Eintrag in einer Zeile. Zwei Spalten rechnet das Sheet selbst aus:

| Spalte | Bedeutet | Woher |
|---|---|---|
| **Domain offiziell?** | ja = die Adresse endet auf eine Domain aus dem Tab „Zugelassene Domains“ (z. B. @bundestag.de) | Tab „Zugelassene Domains“ |
| **Name auf Liste?** | ja = Vor- und Nachname finden sich im Tab „Abgeordnete“ | Tab „Abgeordnete“ |

**Am Prüftag:**
1. Trag in der Spalte **„Freigeben (ja/nein)“** bei jeder Zeile **ja** oder **nein** ein. Faustregel:
   - Beide Prüfspalten „ja“: normalerweise freigeben.
   - „Domain offiziell?“ nein: Der Eintrag kommt von keiner offiziellen Adresse. Lieber nein, oder vorher im Büro nachfragen.
   - „Name auf Liste?“ nein: Oft ist es nur ein Tippfehler oder ein Spitzname. Schau, ob du die Person in der Liste findest.
   - Steht jemand doppelt drin: nur eine Zeile mit ja.
2. Öffne **Admin → Einträge & Freigaben** und klicke auf **„Freigaben aus dem Google Sheet übernehmen“**.
3. Leere Zellen bleiben unentschieden. Du kannst später ändern und noch einmal übernehmen.

Öffentlich wird alles, was freigegeben ist, **ab dem Ergebnis-Datum** (Abschnitt 4).

**Was sonst noch geht:**
- **Tippfehler** im Satz korrigierst du unter Admin → Einträge & Freigaben → „Tippfehler korrigieren“. Der Original-Satz bleibt gespeichert.
- **Freigeben oder ablehnen** geht dort auch direkt. Maßgeblich ist, was zuletzt übernommen wurde.
- **Zieht jemand seinen Eintrag über den Link in der Mail zurück**, wird er sofort gelöscht, auch im Sheet. Dort steht dann „zurückgezogen (gelöscht)“.
- **„Noch nicht im Sheet“** (gelber Hinweis): Die Seite versucht es alle 15 Minuten erneut, sofort geht es mit „Verbindung prüfen und fehlende Einträge nachtragen“.

---

## 4. Wie du den Stand siehst

**Übersicht:**

| Zahl | Bedeutet |
|---|---|
| Unbestätigt | eingetragen, Mail-Link noch nicht geklickt |
| Bestätigt | wartet auf deine Prüfung im Sheet |
| Freigegeben | wird ab dem Ergebnis-Datum öffentlich gezeigt |
| Abgelehnt | wird nicht veröffentlicht |
| Zurückgezogen | Satz und Daten gelöscht |

Darunter stehen die **letzten Admin-Aktionen**: wer wann was getan hat.

---

## 5. Texte, Datum & Einladung

- **Petitionstext:** Er erscheint auf der Startseite. Ist das Feld leer, steht dort „Hier steht bald der Petitionstext.“
- **Datum der Ergebnis-Veröffentlichung:**
  - Ab diesem Tag ist die Liste **„Alle Stimmen“** öffentlich.
  - Die Danke-Seite nennt das Datum.
  - Ist das Feld leer, fällt der Satz auf der Danke-Seite weg, und die Liste bleibt verborgen.

Änderungen sind sofort sichtbar.

**Einladung:** Unter „Einladung“ steht ein fertiger Text zum Kopieren für euren eigenen Versand. Er enthält den Link und den Hinweis, die offizielle Adresse (@bundestag.de) zu nutzen.
