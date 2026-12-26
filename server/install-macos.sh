#!/usr/bin/env bash
# RoomCast server per macOS - SPERIMENTALE, non ancora provato su un Mac.
set -euo pipefail
command -v brew >/dev/null || { echo "Serve Homebrew: https://brew.sh"; exit 1; }
SRC="$(cd "$(dirname "$0")" && pwd)"
APP="$HOME/Library/Application Support/RoomCast"
brew install snapcast shairport-sync python
mkdir -p "$APP/web"
cp "$SRC/roomcast.py" "$APP/"
cp "$SRC"/web/* "$APP/web/"
CONF="$(brew --prefix)/etc/snapserver.conf"
[ -f "$CONF" ] && [ ! -f "$CONF.before-roomcast" ] && cp "$CONF" "$CONF.before-roomcast"
cat > "$CONF" <<CFG
[stream]
source = airplay://$(brew --prefix)/bin/shairport-sync?name=AirPlay&devicename=RoomCast&port=5000
buffer = 500
CFG
printf '{"snapserver_conf": "%s", "service": "snapcast", "data_dir": "%s"}\n' "$CONF" "$APP" > "$APP/config.json"
echo "Avvia il server:   snapserver -c \"$CONF\""
echo "Poi la pagina web: ROOMCAST_CONFIG=\"$APP/config.json\" python3 \"$APP/roomcast.py\""
