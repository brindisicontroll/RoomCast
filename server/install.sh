#!/usr/bin/env bash
# RoomCast server per Debian, Ubuntu e Raspberry Pi OS.
#   sudo ./install.sh              installa o aggiorna
#   sudo ./install.sh --uninstall  rimuove RoomCast (lascia Snapcast)
set -euo pipefail

APP=/opt/roomcast
PKG=/usr/share/roomcast           # presente quando RoomCast arriva dal pacchetto .deb
CONF_DIR=/etc/roomcast
SNAP=/etc/snapserver.conf
SRC="$(cd "$(dirname "$0")" && pwd)"

[ "$(id -u)" -eq 0 ] || { echo "Esegui con sudo."; exit 1; }
command -v apt-get >/dev/null || { echo "Serve una distribuzione con apt (Debian, Ubuntu, Raspberry Pi OS)."; exit 1; }

# dal pacchetto, file e servizio li gestisce apt: qui resta solo la configurazione
PACKAGED=""; [ "$SRC" = "$PKG" ] && PACKAGED=1

if [ "${1:-}" = "--uninstall" ]; then
  [ -n "$PACKAGED" ] && { echo "Installato con apt: sudo apt remove roomcast"; exit 1; }
  systemctl disable --now roomcast 2>/dev/null || true
  rm -rf "$APP" "$CONF_DIR" /etc/systemd/system/roomcast.service
  [ -f "$SNAP.before-roomcast" ] && mv "$SNAP.before-roomcast" "$SNAP" && systemctl restart snapserver
  systemctl daemon-reload
  echo "RoomCast rimosso."
  exit 0
fi

if [ "${1:-}" = "--update" ]; then
  # aggiorna solo il programma: password, configurazione e Snapcast restano com'erano
  [ -d "$APP" ] || { echo "RoomCast non è installato."; exit 1; }
  [ -f "$PKG/install.sh" ] && { echo "Installato con apt: sudo apt update && sudo apt install --only-upgrade roomcast"; exit 1; }
  install -m 755 "$SRC/roomcast.py" "$APP/roomcast.py"
  install -m 644 "$SRC"/web/* "$APP/web/"
  python3 "$APP/roomcast.py" enable-progress || true
  systemctl restart roomcast
  python3 "$APP/roomcast.py" telemetry-notice || true
  echo "RoomCast aggiornato."
  exit 0
fi

# valori: variabili d'ambiente per installare senza domande
NAME="${ROOMCAST_NAME:-}"
MODE="${ROOMCAST_MODE:-}"        # password | open
PASS="${ROOMCAST_PASSWORD:-}"
CONFIGURE="${ROOMCAST_SNAPCAST:-}"  # keep | new

# una configurazione Snapcast già personalizzata non va sovrascritta senza chiedere
if [ -z "$CONFIGURE" ]; then
  CONFIGURE=new
  if command -v snapserver >/dev/null && grep -E '^source[[:space:]]*=' "$SNAP" 2>/dev/null | grep -qv 'pipe:///tmp/snapfifo?name=default'; then
    echo "Ho trovato una configurazione Snapcast già personalizzata."
    read -rp "La tengo così com'è e aggiungo solo RoomCast? [S/n]: " c
    [[ "${c:-s}" =~ ^[SsYy] ]] && CONFIGURE=keep
  fi
fi
if [ "$CONFIGURE" = "new" ]; then
  if [ -z "$NAME" ]; then read -rp "Nome da mostrare in AirPlay [RoomCast]: " NAME; NAME="${NAME:-RoomCast}"; fi
  [[ "$NAME" =~ ^[A-Za-z0-9\ _.-]{1,30}$ ]] || { echo "Nome non valido."; exit 1; }
fi
if [ -z "$MODE" ]; then
  echo "Chi può comandare il server dalla rete di casa?"
  echo "  1) solo chi conosce la password (consigliato; Snapdroid fa da cassa ma non da telecomando)"
  echo "  2) chiunque sia collegato alla rete"
  read -rp "Scelta [1]: " c; if [ "${c:-1}" = "2" ]; then MODE=open; else MODE=password; fi
fi
if [ "$MODE" = "password" ] && [ -z "$PASS" ]; then
  while true; do
    read -rsp "Password (almeno 8 caratteri): " PASS; echo
    [ "${#PASS}" -ge 8 ] || { echo "Troppo corta."; continue; }
    read -rsp "Ripetila: " AGAIN; echo
    [ "$PASS" = "$AGAIN" ] && break
    echo "Le due password non coincidono."
  done
fi

if [ "$CONFIGURE" = "new" ]; then
echo "==> Installo i pacchetti"
apt-get update -qq
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq snapserver shairport-sync avahi-daemon python3 >/dev/null
# per app, radio e Bluetooth: se non si installano, il resto funziona lo stesso
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ffmpeg bluez bluez-alsa-utils >/dev/null || echo "Audio da app, radio e Bluetooth non disponibili: pacchetti non installati."
# shairport-sync lo avvia snapserver: il servizio a parte darebbe un doppione
systemctl disable --now shairport-sync >/dev/null 2>&1 || true

echo "==> Configuro Snapcast"
[ -f "$SNAP" ] && [ ! -f "$SNAP.before-roomcast" ] && cp "$SNAP" "$SNAP.before-roomcast"
# Snapcast 0.33+ usa [tcp-control], le versioni precedenti [tcp]
if grep -q '^\[tcp-control\]' "$SNAP.before-roomcast" 2>/dev/null; then CTL=tcp-control; else CTL=tcp; fi
if [ "$MODE" = "open" ]; then CTL_BIND=0.0.0.0; else CTL_BIND=127.0.0.1; fi
cat > "$SNAP" <<CFG
# generato da RoomCast (originale in $SNAP.before-roomcast)
[server]

[http]
bind_to_address = 127.0.0.1

[$CTL]
bind_to_address = $CTL_BIND

[stream]
source = airplay:///shairport-sync?name=AirPlay&devicename=$NAME&port=5000
buffer = 500
CFG
else
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq python3 >/dev/null
fi

echo "==> Installo la pagina web"
# prima dell'eventuale riavvio di Snapcast, che rilancia Shairport Sync
[ -f "$SRC/roomcast.py" ] && SELF="$SRC/roomcast.py" || SELF="$APP/roomcast.py"
python3 "$SELF" enable-progress || true
install -d "$APP/web" "$CONF_DIR" /var/lib/roomcast
if [ -z "$PACKAGED" ]; then
install -m 755 "$SRC/roomcast.py" "$APP/roomcast.py"
install -m 644 "$SRC"/web/* "$APP/web/"
fi
HASH=""
[ "$MODE" = "password" ] && HASH="$(printf '%s\n' "$PASS" | python3 "$APP/roomcast.py" hash-password)"
umask 077
printf '{"password_hash": "%s"}\n' "$HASH" > "$CONF_DIR/config.json"
umask 022
# conteggio anonimo: acceso in partenza, con l'avviso; senza terminale decide l'avviso nell'app
COUNT="${ROOMCAST_TELEMETRY:-}"
if [ -z "$COUNT" ] && [ -t 0 ]; then
  echo
  python3 "$APP/roomcast.py" telemetry-notice
  read -rp "Lo lascio acceso? [S/n]: " COUNT || COUNT=""
  COUNT="${COUNT:-s}"
fi
if [ -n "$COUNT" ]; then
  if [[ "$COUNT" =~ ^[SsYy1] ]]; then python3 "$APP/roomcast.py" telemetry on; else python3 "$APP/roomcast.py" telemetry off; fi
fi
[ -n "$PACKAGED" ] || cat > /etc/systemd/system/roomcast.service <<UNIT
[Unit]
Description=RoomCast (pagina web e API multi-room)
After=network-online.target snapserver.service
Wants=network-online.target

[Service]
ExecStart=/usr/bin/python3 $APP/roomcast.py
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable snapserver roomcast >/dev/null 2>&1
systemctl restart roomcast
# tenendo la configurazione esistente la musica non si interrompe
[ "$CONFIGURE" = "new" ] && systemctl restart snapserver

IP="$(hostname -I | awk '{print $1}')"
echo
echo "Fatto."
echo "  Pagina web:  http://$IP:8780"
[ "$CONFIGURE" = "new" ] && echo "  AirPlay:     scegli «$NAME» dall'iPhone"
if [ "$CONFIGURE" = "keep" ] && [ "$MODE" = "password" ] && ss -ltnH 'sport = :1705' | grep -qv '127.0.0.1'; then
  echo "  Attenzione: la porta di controllo Snapcast 1705 resta aperta senza password, come nella tua configurazione."
fi
echo "  App: trovano il server da soli sulla stessa rete"
echo "  Stanze Raspberry/Linux: curl -fsSL http://$IP:8780/room.sh | sudo bash"
exit 0
