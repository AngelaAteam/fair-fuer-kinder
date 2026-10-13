# Admin-Anleitung „Fair für Kinder“

Für die Initiatorin. Ohne Technik-Vorwissen.
Der Admin-Bereich liegt unter **`/admin`** (z. B. `https://delia.ateam.berlin/admin`).

---

## 1. Erstes Mal anmelden

1. Öffne `/admin` und klicke auf **„Erstes Mal hier oder Passwort vergessen?“**.
2. Gib deine E-Mail-Adresse ein. Nur freigegebene Adressen bekommen eine Mail, alle anderen sehen dieselbe Meldung, bekommen aber nichts.
3. Klicke in der Mail auf **„Passwort festlegen“** und danach auf der Seite auf **„Weiter zum Passwort“**.
4. Wähle ein Passwort mit **mindestens 12 Zeichen**, am besten aus deinem Passwort-Manager.
5. **Zwei-Faktor einrichten:** Klicke auf „QR-Code anzeigen“ und scanne ihn mit einer Authenticator-App (1Password, Google Authenticator, Apple Passwörter). Gib dann den 6-stelligen Code aus der App ein.

Danach meldest du dich immer so an: **E-Mail + Passwort**, dann **6-stelliger Code aus der App**.

> **Handy verloren?** Dann kommst du nicht mehr hinein, das ist gewollt. Melde dich bei Angela, sie kann die 2FA in Supabase zurücksetzen.

---

## 2. Wie die Codes funktionieren

**Bild dazu:** Jeder Code ist ein Schlüssel. Die Datenbank bewahrt aber nicht den Schlüssel auf, sondern nur einen **Abdruck** davon, wie eine Wachsform. Probiert jemand einen Schlüssel, prüft die Seite, ob er in die Form passt.

Das hat drei Folgen:

- **Auch du siehst die Codes später nicht mehr.** Den Klartext gibt es nur in dem Moment, in dem er erzeugt und verschickt wird. Selbst wer die Datenbank stiehlt, findet keine Codes.
- **Erzeugen und Verschicken sind ein einziger Schritt.** Es gibt keinen Zwischenschritt „Codes erzeugen, ansehen, später verschicken“.
- **Ein neuer Code ersetzt den alten.** Wer einen neuen bekommt, kann den alten nicht mehr benutzen.

Was ein Code ist: 8 Zeichen, zum Beispiel `K7MX-4PRH`. Die Zeichen 0, O, 1 und I kommen nicht vor, weil man sie leicht verwechselt. Zufällig erzeugt, nicht zu erraten. Jeder Code gehört zu genau einer Person und lässt sich einmal einlösen.

### Welcher Code gehört zu wem?

- Unter **Personen & Versand** steht bei jeder Person **„Code beginnt mit K7“**. Das reicht zum Wiedererkennen, aber nicht zum Erraten.
- Auf der **Übersicht** gibt es das Feld **„Wem gehört dieser Code?“**. Liest dir jemand am Telefon einen Code vor, tippst du ihn dort ein und siehst Name, Partei und Stand (gültig / eingelöst / gesperrt).

### Was „eingelöst“ heißt

Ein Code ist erst eingelöst, wenn die Person **den Link in ihrer Bestätigungsmail geöffnet und auf „Jetzt bestätigen“ geklickt** hat. Erst dann ist er gesperrt. Name und Partei kommen immer aus dem Code. Niemand kann sie selbst eintippen.

---

## 3. Schritt für Schritt: Liste rein, Codes raus

### Schritt 1: Liste vorbereiten

Eine Tabelle in Excel oder Numbers mit diesen Spalten (die Reihenfolge ist egal):

| Name | Partei | E-Mail | Wahlkreis |
|---|---|---|---|
| Erika Musterfrau | SPD | erika.musterfrau@bundestag.de | Köln I |

- **Name** und **Partei** sind Pflicht. Die Partei steht später öffentlich neben dem Satz.
- **E-Mail** fehlt? Das ist erlaubt, die Person bekommt dann einen Brief (siehe Schritt 5).
- **Wahlkreis** ist freiwillig.
- Speichern als **CSV** (Excel: „Datei → Speichern unter → CSV UTF-8“).

### Schritt 2: Importieren

**Liste importieren** → Datei wählen → **Vorschau prüfen**:

- Grün gezählt: neue Personen.
- Gelb gelistet: Zeilen mit Fehlern (fehlende Partei, kaputte Mail-Adresse, doppelte Adresse). Diese Zeilen werden **nicht** importiert. Korrigiere sie in der Datei und lade sie noch einmal hoch. Wer schon importiert ist, wird übersprungen.
- Passt alles, klickst du auf **„… Personen importieren“**.

Einzelne Nachzügler trägst du unten unter **„Einzelne Person hinzufügen“** ein.

### Schritt 3: Testversand

Bevor alle 630 Einladungen rausgehen:

1. Füge **2–3 Personen aus befreundeten Büros** einzeln hinzu (oder dich selbst mit einer zweiten Adresse).
2. Klicke bei ihnen auf **„Einladung senden“**.
3. Frag nach: Ist die Mail angekommen? Im Posteingang oder im Spam? Lässt sich der Code einlösen?

Erst wenn das klappt, geht es weiter.

### Schritt 4: Einladungen in Etappen

**Personen & Versand → Kasten „1. Einladungen“**:

- Stell **„Nächste 25 senden“** ein und klicke. Zwischen zwei Mails wartet die Seite automatisch 1,5 Sekunden. **Lass die Seite offen**, bis die Meldung kommt.
- **Empfehlung:** am ersten Tag 2–3 Etappen à 25, dann 50 pro Stunde. So sind alle rund 630 Personen in 2 Tagen eingeladen, ohne dass es nach Massenmail aussieht.
- Jede Mail ist persönlich: Anrede mit Name, eigener Code und ein Link, der den Code schon ins Feld einträgt.

### Schritt 5: Unzustellbare Mails

Kommt eine Mail zurück („Delivery failed“ in deinem Postfach):

1. Such die Person unter **Personen & Versand** und klicke auf **„Mail kam zurück“**.
2. Für alle so markierten und alle ohne E-Mail: **Kasten „3. Briefe“ → „Brief-Tabelle herunterladen“**.
3. Die Datei hat die Spalten Name, Partei, Wahlkreis und Code. Damit machst du in Word einen **Seriendruck** (Sendungen → Seriendruck → Empfänger auswählen → vorhandene Liste).
4. **Wichtig:** Die Datei enthält die Codes im Klartext. Lösche sie nach dem Druck.

### Schritt 6: Erinnerung

Nach etwa einer Woche: **Kasten „2. Erinnerung“**, Tage einstellen (z. B. 7), dann klicken.

- Es geht nur an Personen, die vor mehr als 7 Tagen eingeladen wurden und **noch nicht eingelöst** haben.
- Jede Person wird **höchstens einmal** erinnert.
- Die Erinnerung enthält einen **neuen Code**, der alte gilt dann nicht mehr. Das muss so sein, weil die Seite den alten Code nicht kennt.

### Einzelne Codes nachträglich

Bei jeder Person unter **Personen & Versand**:

- **„Neuen Code senden“**: erzeugt einen neuen Code, sperrt den alten und schickt die Mail.
- **„Code sperren“**: macht den Code ungültig, ohne einen neuen zu schicken (z. B. wenn ein Code öffentlich geworden ist).
- Wer schon teilgenommen hat, bekommt keinen neuen Code. Die Knöpfe sind dann ausgeblendet.

---

## 4. Wie du den Stand siehst

**Übersicht**:

| Zahl | Bedeutet |
|---|---|
| Eingeladen | Personen in der Liste |
| Versendet | Einladung per Mail oder als Brief-Code raus |
| Eingelöst | Code eingegeben **und** Mail-Link bestätigt |
| Wartet auf Prüfung | Satz geschrieben, du hast ihn noch nicht freigegeben |
| Freigegeben | öffentlich sichtbar (ab dem Ergebnis-Datum) |

Unter **Personen & Versand** kannst du nach Stand filtern, z. B. „Eingeladen, noch nicht eingelöst“.

> **„Zugestellt“ gibt es im Moment nicht.** Google meldet nicht automatisch, ob eine Mail angekommen ist. Abgeprallte Mails siehst du nur in deinem Postfach und markierst sie von Hand mit „Mail kam zurück“. Wechseln wir später zu einem Versanddienst wie Brevo, kann das automatisch passieren.

---

## 5. Einträge prüfen (Moderation)

**Einträge prüfen → Reiter „Wartet“**:

- **Freigeben**: Der Satz ist öffentlich, sobald das Ergebnis-Datum erreicht ist.
- **Ablehnen**: Der Satz erscheint nicht. Bei Bedarf antwortest du der Person per Mail.
- **Tippfehler korrigieren**: nur Tippfehler. Ändere nie den Inhalt, sonst steht ein Satz unter dem Namen einer Person, den sie so nicht geschrieben hat.
- Einen schon freigegebenen Eintrag kannst du mit **„Wieder offline nehmen“** jederzeit verbergen.

Zieht jemand den Eintrag über den Link in seiner Mail zurück, verschwindet er sofort und der Satz ist gelöscht.

---

## 6. „Code verloren?“-Anfragen

Wer seinen Code nicht findet, füllt auf der Seite ein Formular aus (Name, Partei, E-Mail).

**„Code verloren?“** im Admin:

1. **Prüfe die Adresse.** Passt sie zur Person (z. B. `vorname.nachname@bundestag.de` oder ein bekanntes Büro)? Im Zweifel ruf im Büro an.
2. Wähle unter **„Gehört zu“** die Person. Passende Namen werden vorgeschlagen.
3. **„Neuen Code an … senden“**: Der neue Code geht an die Adresse aus der Anfrage, der alte wird gesperrt.
4. Kommt dir die Anfrage komisch vor: **Ablehnen**.

---

## 7. Texte & Datum

- **Petitionstext**: erscheint auf der Startseite. Leer = dort steht „Hier steht bald der Petitionstext.“
- **Datum der Ergebnis-Veröffentlichung**:
  - Ab diesem Tag ist die Liste **„Alle Stimmen“** öffentlich.
  - Die Danke-Seite sagt dann: „Die Ergebnisse werden am … geteilt.“
  - Leer = der Satz auf der Danke-Seite fällt weg, und die Liste bleibt verborgen.

Änderungen sind sofort sichtbar.
