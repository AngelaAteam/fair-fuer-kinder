#!/usr/bin/env bash
# Neue Version vom GitHub-Repo holen, bauen und neu starten.
# Auf dem Server als Nutzer „claude“ ausführen:  bash /var/www/fair-fuer-kinder/betrieb/aktualisieren.sh
set -euo pipefail
cd /var/www/fair-fuer-kinder

echo "→ Neueste Version holen"
sudo -u ffk -H git pull --ff-only

echo "→ Pakete installieren und bauen"
sudo -u ffk -H bash -c 'set -a; . /etc/fair-fuer-kinder/env; set +a; npm ci --no-audit --no-fund && npm run build'

echo "→ Datenbank-Änderungen prüfen (nur Anzeige — einspielen geschieht vom Mac aus)"

echo "→ Neu starten"
sudo systemctl restart fair-fuer-kinder
sleep 3
systemctl is-active fair-fuer-kinder && curl -s -o /dev/null -w "Startseite: %{http_code}\n" http://127.0.0.1:3008/
