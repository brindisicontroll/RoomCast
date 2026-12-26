#!/usr/bin/env bash
# Crea i pacchetti di un rilascio in release/.   uso: scripts/release.sh 0.1.0 [utente/repository]
set -euo pipefail
V="${1:?versione, es. 0.1.0}"
REPO="${2:-}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/release"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
DOTNET="${DOTNET:-dotnet}"
rm -rf "$OUT"; mkdir -p "$OUT"

MAKENSIS="${MAKENSIS:-makensis}"
command -v "$MAKENSIS" >/dev/null || { echo "Serve makensis (apt install nsis)."; exit 1; }

publish() {  # $1 = runtime, poi opzioni aggiuntive
  local rt="$1"; shift
  "$DOTNET" publish "$ROOT/app/RoomCast.csproj" -c Release -r "$rt" --self-contained \
    -p:PublishReadyToRun=true -p:DebugType=none -p:SatelliteResourceLanguages=en \
    -p:Version="$V" -p:RepoSlug="$REPO" -o "$TMP/$rt" "$@"
}

# Windows: file già scompattati (avvio veloce) dentro un installer compresso (download piccolo)
publish win-x64
cp "$ROOT/LICENSE" "$TMP/win-x64/"
"$MAKENSIS" -V2 -DVERSION="$V" -DSOURCE="$TMP/win-x64" -DOUTFILE="$OUT/RoomCast-Setup.exe" "$ROOT/installer/roomcast.nsi"

for arch in x64 arm64; do
  publish "linux-$arch" -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
  d="$TMP/pkg-$arch/RoomCast"; mkdir -p "$d"
  cp "$TMP/linux-$arch/RoomCast" "$ROOT/LICENSE" "$d/"
  chmod +x "$d/RoomCast"
  tar -C "$TMP/pkg-$arch" -czf "$OUT/RoomCast-$V-linux-$arch-experimental.tar.gz" RoomCast
done

s="$TMP/server/roomcast-server"; mkdir -p "$s"
cp -r "$ROOT/server/." "$s/"
sed -i "s|^VERSION = \"0.0.0-dev\".*|VERSION = \"$V\"|; s|^REPOSITORY = \"\".*|REPOSITORY = \"$REPO\"|" "$s/roomcast.py"
cp "$ROOT/LICENSE" "$s/"
rm -rf "$s/__pycache__"
chmod +x "$s"/*.sh
tar -C "$TMP/server" -czf "$OUT/roomcast-server-$V.tar.gz" roomcast-server
(cd "$TMP/server" && python3 -c 'import shutil,sys; shutil.make_archive(sys.argv[1], "zip", ".", "roomcast-server")' "$OUT/roomcast-server-$V")

bash "$ROOT/packaging/deb/build.sh" "$s" "$V" "$OUT"
(cd "$OUT" && sha256sum -- * > SHA256SUMS.txt)
ls -lh "$OUT"
