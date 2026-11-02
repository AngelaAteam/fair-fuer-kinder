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

## 2. Wer mitmachen darf

Es gibt **keine Einladungscodes** mehr. Mitmachen kann jede Person, die beides erfüllt:

1. Sie wählt einen **Namen aus der Abgeordneten-Liste**. Name und Partei kommen fest aus der Liste, eintippen kann man sie nicht.
2. Sie bestätigt eine **E-Mail-Adresse mit zugelassener Domain**, zurzeit `@bundestag.de`. Erst der Klick auf den Link in der Mail beweist, dass die Person dieses Postfach wirklich benutzt.

**Jeder Name kann nur einmal belegt werden.** Wer zuerst bestätigt, hat den Namen. Lehnst du einen Eintrag ab, ist der Name wieder frei.

Büros dürfen für ihre Abgeordneten mitmachen. Deshalb prüfst du jeden Eintrag, bevor er öffentlich wird (siehe Abschnitt 5).

---

## 3. Die Listen pflegen: im Google Sheet

Beide Listen stehen im Google Sheet **„Bundestag_Abgeordnete_21WP“**:

| Tab | Inhalt | Was du dort tust |
|---|---|---|
| **Zugelassene Domains** | eine Domain pro Zeile in Spalte A, z. B. `@bundestag.de` | Domain ergänzen oder streichen |
| **Abgeordnete** | Vorname, Nachname, Partei, Fraktion, Titel, optional E-Mail | Personen ergänzen, korrigieren, entfernen |

**Wann die Seite Änderungen übernimmt:**
- Automatisch **alle 15 Minuten**.
- Sofort mit dem Knopf unter **Admin → Texte, Datum & Listen → „Jetzt aus dem Google Sheet laden“**. Dort siehst du auch, welche Domains gerade gelten und wann zuletzt geladen wurde.

**Eingebaute Sicherungen:**
- Ist der Domain-Tab versehentlich leer, behält die Seite die alte Liste.
- Fehlt plötzlich mehr als die Hälfte der Abgeordneten, übernimmt die Seite nichts und meldet das.
- Wer aus dem Tab „Abgeordnete“ verschwindet, wird nur **ausgeblendet**, nicht gelöscht. Ein vorhandener Eintrag bleibt also erhalten.

**Spalte „E-Mail“ im Tab „Abgeordnete“ (freiwillig):** Wenn du sie anlegst und ausfüllst, kannst du aus dem Admin Einladungen verschicken (Abschnitt 4).

---

## 4. Einladungen verschicken (freiwillig)

Ihr könnt den Link `https://delia.ateam.berlin/mitmachen` auch selbst verbreiten, etwa im Newsletter, auf Social Media oder persönlich.

Wenn Abgeordnete eine persönliche Einladung per Mail bekommen sollen, gehst du so vor:

1. Trag im Google Sheet im Tab „Abgeordnete“ eine Spalte **„E-Mail“** mit den Adressen ein und lade die Liste neu.
2. Öffne **Abgeordnete & Einladungen → Kasten „1. Einladungen“**.
3. Stell zum Beispiel **25** ein und klicke auf senden.
   - Zwischen zwei Mails wartet die Seite automatisch 1,5 Sekunden.
   - **Lass die Seite offen**, bis die Meldung kommt.
4. **Mach vorher einen Testversand** an 2–3 befreundete Büros. Frag nach, ob die Mail angekommen ist und ob sie im Spam lag.
5. Danach schickst du rund 50 Mails pro Stunde, bis alle eingeladen sind.

**Erinnerung:** Nach etwa einer Woche gibt es den **Kasten „2. Erinnerung“**. Sie geht nur an Personen, die eingeladen wurden und noch nicht mitgemacht haben, und jede Person bekommt höchstens eine.

**Mail kam zurück** („Delivery failed“ in deinem Postfach): Klick bei der Person auf **„Mail kam zurück“** und korrigiere die Adresse im Google Sheet.

---

## 5. Einträge prüfen (Moderation): das Wichtigste

**Einträge prüfen → Reiter „Wartet“**. Bei jedem Eintrag siehst du die E-Mail-Adresse mit einer **Ampel**:

| Ampel | Bedeutet | Was tun |
|---|---|---|
| 🟢 **Adresse passt zum Namen** | z. B. `erika.musterfrau@bundestag.de` für Erika Musterfrau | normalerweise freigeben |
| 🟡 **Büro-Adresse** | Mitarbeiter-Adresse des Bundestags (endet auf `.ma01`, `.ma02` …) | kurz prüfen: Passt der Satz zur Person? Im Zweifel im Büro nachfragen |
| 🟣 **Adresse passt NICHT** | z. B. jemand anderes mit @bundestag.de hat diesen Namen gewählt | **erst im Büro der Abgeordneten anrufen**, dann entscheiden |

Die Knöpfe:
- **Freigeben:** Der Satz ist öffentlich, sobald das Ergebnis-Datum erreicht ist.
- **Ablehnen:** Der Satz erscheint nicht, und **der Name ist wieder frei**. Die echte Person kann sich dann selbst anmelden.
- **Tippfehler korrigieren:** Nur für Tippfehler gedacht, nie für den Inhalt. Der Original-Satz bleibt im Hintergrund gespeichert, und die Änderung steht im Protokoll.
- **Wieder offline nehmen:** Damit verbirgst du einen schon freigegebenen Eintrag.

Zieht jemand den Eintrag über den Link in der Mail zurück, verschwindet er sofort, und Satz und Adresse sind gelöscht.

**Meldet sich eine Abgeordnete, weil „ihr Name schon belegt“ ist:**
1. Such den Eintrag unter „Einträge prüfen“ und schau auf die Ampel.
2. Ist er nicht von ihr oder ihrem Büro, klick auf **Ablehnen**.
3. Danach kann sie sich selbst anmelden.

---

## 6. Wie du den Stand siehst

**Übersicht:**

| Zahl | Bedeutet |
|---|---|
| Abgeordnete | Personen in der Liste aus dem Google Sheet |
| Eingeladen | Einladungs-Mail verschickt |
| Bestätigt | Mail-Link angeklickt (Name belegt) |
| Wartet auf Prüfung | Satz geschrieben, noch nicht von dir freigegeben |
| Freigegeben | öffentlich sichtbar (ab dem Ergebnis-Datum) |

Darunter stehen die **letzten Admin-Aktionen**: wer wann was getan hat.

---

## 7. Texte & Datum

- **Petitionstext:** Er erscheint auf der Startseite. Ist das Feld leer, steht dort „Hier steht bald der Petitionstext.“
- **Datum der Ergebnis-Veröffentlichung:**
  - Ab diesem Tag ist die Liste **„Alle Stimmen“** öffentlich.
  - Die Danke-Seite nennt das Datum.
  - Ist das Feld leer, fällt der Satz auf der Danke-Seite weg, und die Liste bleibt verborgen.

Änderungen sind sofort sichtbar.
