@AGENTS.md

# fair-fuer-kinder

Kampagnenseite „Fair für Kinder“: Wer den Link hat (Abgeordnete/Büros), registriert sich (Name, Partei, E-Mail), danach freiwillig ein Zitat (Dialog). Kein Double-Opt-in, kein Zurückziehen-Link (Angela). Jede Registrierung geht per Apps Script ins Google Sheet, Tab „Unterstützer“; dort wird vor der Veröffentlichung geprüft und freigegeben. Seit 02.11.2026 ohne Codes.

- Angela ist nicht technisch: auf Deutsch erklären, mit Alltagsbildern, erst erklären, dann handeln.
- **Keine echten Personendaten ansehen** (AVV Verein↔A-Team, 10.11.2026): Claude öffnet weder den Sheet-Tab „Unterstützer“ noch echte Einträge in `teilnahmen`/`admin_protokoll`, auch nicht per SQL. Tests nur mit @example.com-Daten; Abfragen nur als Zählungen/Struktur ohne Inhalte. Prüfen/Freigeben/Löschen macht Delia im Admin bzw. Sheet.
- Zugangsdaten nur in `.env.local`. Nie in Code, Repo oder Chat. Domain und Absender nur als Umgebungsvariable.
- Ziel-Server pinky (64.226.91.175), eigener Prozess und eigener Linux-Nutzer. Vor Server-Änderungen fragen. `hungry.ateam.berlin` niemals anfassen.
- Phasen: 1 Rohbau-Screens · 2 Code-System + Mails + Tests · 3 Admin · 4 Sicherheit + Datenschutz · 5 Livegang + README + OWASP-Review.
- Design nur grob; Feinschliff am Ende. Buttons: schwarze Schrift auf Magenta. Logo bleibt weiß auf Magenta.
