#!/usr/bin/env bash
# Crea roomcast_<versione>_all.deb.   uso: packaging/deb/build.sh CARTELLA_SERVER VERSIONE DESTINAZIONE
set -euo pipefail
SRC="$1"; V="$2"; OUT="$3"
HERE="$(cd "$(dirname "$0")" && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
chmod 755 "$T"
install -d "$T/DEBIAN" "$T/opt/roomcast/web" "$T/usr/share/roomcast" "$T/usr/sbin" "$T/usr/lib/systemd/system" "$T/usr/share/doc/roomcast"
install -m 755 "$SRC/roomcast.py" "$T/opt/roomcast/roomcast.py"
install -m 644 "$SRC"/web/* "$T/opt/roomcast/web/"
install -m 755 "$SRC/install.sh" "$HERE/update" "$T/usr/share/roomcast/"
install -m 755 "$HERE/roomcast-setup" "$T/usr/sbin/"
install -m 644 "$HERE"/roomcast.service "$HERE"/roomcast-update.service "$HERE"/roomcast-update.timer "$T/usr/lib/systemd/system/"
install -m 644 "$HERE/../../LICENSE" "$T/usr/share/doc/roomcast/copyright"
install -m 755 "$HERE/postinst" "$HERE/prerm" "$HERE/postrm" "$T/DEBIAN/"
cat > "$T/DEBIAN/control" <<CTL
Package: roomcast
Version: $V
Section: sound
Priority: optional
Architecture: all
Depends: python3, snapserver, shairport-sync, avahi-daemon
Recommends: ffmpeg, bluez, bluez-alsa-utils
Maintainer: brindisicontroll <noreply@github.com>
Homepage: https://roomcast.brindisicontroll.eu
Description: Synchronized multiroom audio with AirPlay
 Web page and API on top of Snapcast and Shairport Sync.
 Run "sudo roomcast-setup" after installing.
CTL
dpkg-deb --root-owner-group --build "$T" "$OUT/roomcast_${V}_all.deb" >/dev/null
