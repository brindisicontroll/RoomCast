#!/usr/bin/env bash
# Crea RoomCast.app e il .dmg per Mac Apple Silicon (serve macOS con Homebrew).   uso: mac/build.sh
set -euo pipefail
app=out/RoomCast.app
rm -rf out; mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$app/Contents/Frameworks"
xcrun swiftc -parse-as-library -O -target arm64-apple-macos13.0 \
  ios/{Theme,Api,Store,Demo,Rooms,ServerView,Welcome}.swift mac/*.swift -o "$app/Contents/MacOS/RoomCast"
cp mac/Info.plist "$app/Contents/"
cp ios/easysolutions.png "$app/Contents/Resources/"

# motore audio: snapclient di Homebrew (GPL-3.0) con le sue librerie dentro l'app
brew list snapcast >/dev/null 2>&1 || brew install snapcast
brew list dylibbundler >/dev/null 2>&1 || brew install dylibbundler
cp "$(brew --prefix snapcast)/bin/snapclient" "$app/Contents/MacOS/snapclient"
chmod u+w "$app/Contents/MacOS/snapclient"
dylibbundler -od -b -x "$app/Contents/MacOS/snapclient" -d "$app/Contents/Frameworks" -p @executable_path/../Frameworks/
cp LICENSE "$app/Contents/Resources/LICENSE"
printf 'snapclient: Snapcast %s, GPL-3.0, https://github.com/snapcast/snapcast\n' "$(brew list --versions snapcast | cut -d' ' -f2)" > "$app/Contents/Resources/snapclient.txt"

# la versione minima di macOS è quella richiesta dal motore audio incluso
min=$( (for f in "$app/Contents/MacOS/snapclient" "$app"/Contents/Frameworks/*.dylib; do otool -l "$f" | awk '/LC_BUILD_VERSION/{b=1} b&&/minos/{print $2; b=0}'; done; echo 13.0) | sort -V | tail -1)
plutil -replace LSMinimumSystemVersion -string "$min" "$app/Contents/Info.plist"
echo "macOS minimo: $min"

mkdir -p out/icons out/RoomCast.iconset
python3 ios/icons.py out/icons
for s in 16 32 128 256 512; do
  sips -z $s $s out/icons/Icon60@3x.png --out "out/RoomCast.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) out/icons/Icon60@3x.png --out "out/RoomCast.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
python3 - <<'PY'
import subprocess, sys
# icona grande disegnata alla misura piena, non ingrandita
src = open("ios/icons.py").read().split("for name, size")[0]
exec(src); png("out/RoomCast.iconset/icon_512x512@2x.png", 1024); png("out/RoomCast.iconset/icon_512x512.png", 512)
PY
iconutil -c icns out/RoomCast.iconset -o "$app/Contents/Resources/RoomCast.icns"

codesign --force -s - "$app"/Contents/Frameworks/*.dylib "$app/Contents/MacOS/snapclient"
codesign --force -s - "$app"
codesign --verify --deep "$app"
mkdir out/dmg; cp -R "$app" out/dmg/; ln -s /Applications out/dmg/Applications
hdiutil create -volname RoomCast -srcfolder out/dmg -ov -format UDZO out/RoomCast-mac-arm64.dmg
