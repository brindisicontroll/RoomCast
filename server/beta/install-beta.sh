#!/usr/bin/env bash
# RoomCast, motore beta (rc-airplay + rc-server al posto di Shairport + Snapcast).
# Solo AirPlay e volumi per stanza per ora: app, Bluetooth e radio restano da fare.
# Richiede che il server abbia già un biglietto beta valido (sbloccato dall'app).
#   sudo ./install-beta.sh              passa al motore beta
#   sudo ./install-beta.sh --uninstall  torna a Snapcast + Shairport
set -euo pipefail

APP=/opt/roomcast
ENGINE_DIR="$APP/engine"
CONF_DIR=/etc/roomcast
SRC="$(cd "$(dirname "$0")" && pwd)"

[ "$(id -u)" -eq 0 ] || { echo "Esegui con sudo."; exit 1; }
command -v systemctl >/dev/null || { echo "Serve systemd (Debian, Ubuntu, Raspberry Pi OS)."; exit 1; }
[ -d "$APP" ] || { echo "RoomCast non è installato: installa prima server/install.sh."; exit 1; }

if [ "${1:-}" = "--uninstall" ]; then
  systemctl disable --now roomcast-engine.target rc-airplay rc-server 2>/dev/null || true
  rm -f /etc/systemd/system/rc-airplay.service /etc/systemd/system/rc-server.service /etc/systemd/system/roomcast-engine.target
  systemctl daemon-reload
  python3 - "$CONF_DIR/config.json" <<'PY'
import json, sys
p = sys.argv[1]
c = json.load(open(p))
c["engine"] = "snapcast"
c["service"] = "snapserver"
json.dump(c, open(p, "w"))
PY
  systemctl enable --now snapserver >/dev/null 2>&1 || true
  systemctl restart roomcast
  echo "Motore beta rimosso: torno a Snapcast + Shairport."
  exit 0
fi

if ! python3 - "$CONF_DIR/config.json" <<'PY'
import json, os, sys
try:
    c = json.load(open(sys.argv[1]))
except (OSError, ValueError):
    print("RoomCast non è ancora configurato: esegui prima sudo roomcast-setup.")
    sys.exit(1)
data_dir = c.get("data_dir", "/var/lib/roomcast")
try:
    beta = json.load(open(os.path.join(data_dir, "beta.json")))
except (OSError, ValueError):
    beta = {}
sys.exit(0 if beta.get("ticket") else 1)
PY
then
  echo "Questo server non ha ancora un biglietto beta valido: sblocca il codice nell'app prima."
  exit 1
fi

echo "==> Fermo Snapcast e Shairport Sync"
systemctl disable --now snapserver shairport-sync >/dev/null 2>&1 || true

echo "==> Installo il motore beta"
install -d "$ENGINE_DIR" "$CONF_DIR" /var/lib/roomcast /run/roomcast
install -m 755 "$SRC/rc-airplay" "$SRC/rc-server" "$ENGINE_DIR/"
[ -f "$SRC/chiave.pem" ] && install -m 600 "$SRC/chiave.pem" "$ENGINE_DIR/chiave.pem"
[ -f "$CONF_DIR/beta-airplay.env" ] || printf 'NAME=%s\n' "$(hostname)" > "$CONF_DIR/beta-airplay.env"
install -m 644 "$SRC/rc-airplay.service" "$SRC/rc-server.service" "$SRC/roomcast-engine.target" /etc/systemd/system/

python3 - "$CONF_DIR/config.json" <<'PY'
import json, sys
p = sys.argv[1]
c = json.load(open(p))
c["engine"] = "beta"
c["service"] = "roomcast-engine.target"
json.dump(c, open(p, "w"))
PY

systemctl daemon-reload
systemctl enable rc-airplay rc-server roomcast-engine.target
# "restart", non "enable --now": a un reinstallo (aggiornamento del pacchetto) serve
# ripartire anche se il servizio è già attivo, altrimenti resta sulla riga di comando vecchia
systemctl restart rc-airplay rc-server
systemctl restart roomcast

echo
echo "Fatto. Motore beta attivo: AirPlay, cast dalle app, Bluetooth e radio passano da rc-airplay/rc-server."
echo "Per tornare indietro: sudo ./install-beta.sh --uninstall"
