#!/usr/bin/env bash
# RoomCast, motore beta (rc-airplay + rc-server al posto di Shairport + Snapcast).
# Richiede che il server abbia già un biglietto beta valido (sbloccato dall'app).
#   sudo ./install-beta.sh              passa al motore beta
#   sudo ./install-beta.sh --uninstall  torna a Snapcast + Shairport
set -euo pipefail

APP=/opt/roomcast
ENGINE_DIR="$APP/engine"
CONF_DIR=/etc/roomcast
SRC="$(cd "$(dirname "$0")" && pwd)"
STATUS=/var/lib/roomcast/beta-install.json

# l'app legge questo file per mostrare l'avanzamento vero (scaricamento/installazione/errore)
write_status() {
  mkdir -p "$(dirname "$STATUS")"
  python3 -c 'import json,sys,time; json.dump({"state": sys.argv[1], "message": sys.argv[2], "at": time.time()}, open(sys.argv[3], "w"))' "$1" "${2:-}" "$STATUS"
}
trap 'write_status error "installazione non riuscita"' ERR

# aspetta che i servizi dati siano davvero attivi (non solo che "restart" sia tornato subito):
# la schermata di avanzamento nell'app deve dire "operativo" solo quando lo è per davvero
wait_active() {
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    systemctl is-active --quiet "$@" && return 0
    sleep 1
  done
  return 1
}

[ "$(id -u)" -eq 0 ] || { write_status error "serve sudo"; echo "Esegui con sudo."; exit 1; }
command -v systemctl >/dev/null || { write_status error "serve systemd"; echo "Serve systemd (Debian, Ubuntu, Raspberry Pi OS)."; exit 1; }
[ -d "$APP" ] || { write_status error "RoomCast non installato"; echo "RoomCast non è installato: installa prima server/install.sh."; exit 1; }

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
  write_status restarting "Riavvio il server"
  # Shairport Sync non va riacceso come servizio a parte: Snapcast lo lancia da sé
  # (sorgente airplay://), e le due copie si accapigliano sulla porta 5000.
  systemctl enable --now snapserver >/dev/null 2>&1 || true
  systemctl restart roomcast
  wait_active snapserver roomcast || { write_status error "il server non è ripartito bene"; exit 1; }
  write_status done "Tornato a Snapcast e Shairport Sync"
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
  write_status error "biglietto beta mancante"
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

write_status restarting "Riavvio il server"
systemctl daemon-reload
systemctl enable rc-airplay rc-server roomcast-engine.target
# "restart", non "enable --now": a un reinstallo (aggiornamento del pacchetto) serve
# ripartire anche se il servizio è già attivo, altrimenti resta sulla riga di comando vecchia
systemctl restart rc-airplay rc-server
systemctl restart roomcast
wait_active rc-airplay rc-server roomcast || { write_status error "il motore beta non è ripartito bene"; exit 1; }
write_status done "Motore beta attivo"

echo
echo "Fatto. Motore beta attivo: AirPlay, cast dalle app, Bluetooth e radio passano da rc-airplay/rc-server."
echo "Per tornare indietro: sudo ./install-beta.sh --uninstall"
