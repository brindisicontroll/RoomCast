#!/usr/bin/env bash
# Compila l'APK senza Gradle. Serve un Android SDK ($ANDROID_HOME) e un JDK 17+.
#   android/build.sh <versione> <file.apk>
# Firma: ANDROID_KEYSTORE (PKCS12, alias "roomcast") e ANDROID_KEYSTORE_PASSWORD.
set -euo pipefail
V="${1:?versione}"; OUT="$(realpath -m "${2:?file di uscita}")"
A="$(cd "$(dirname "$0")" && pwd)"
BT="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
JAR="$(ls -d "$ANDROID_HOME"/platforms/android-* | sort -V | tail -1)/android.jar"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT

# motore audio: snapclient compilato da Snapdroid (GPL-3.0), versione fissata e verificata
ENGINE_URL="https://github.com/snapcast/snapdroid/releases/download/v0.29.0.2/Snapcast-signed-v0.29.0.2.apk"
ENGINE_SHA="cd835c12ae3bf084ef06064333599040559a871fee48e83f3539e89224b40010"
curl -fsSL "$ENGINE_URL" -o "$T/engine.apk"
echo "$ENGINE_SHA  $T/engine.apk" | sha256sum -c --quiet
unzip -q "$T/engine.apk" 'lib/*/libsnapclient.so' -d "$T/root"

IFS=. read -r major minor patch <<< "$V"
CODE=$((major * 10000 + minor * 100 + patch))
mkdir -p "$T/gen" "$T/classes" "$T/dex"
mkdir -p "$T/gen/app/roomcast"
printf 'package app.roomcast;\nfinal class Build_ { static final String VERSION = "%s"; static final String REPOSITORY = "%s"; }\n' "$V" "${ROOMCAST_REPO:-}" > "$T/gen/app/roomcast/Build_.java"
"$BT/aapt2" compile --dir "$A/res" -o "$T/res.zip"
"$BT/aapt2" link -o "$T/base.apk" -I "$JAR" --manifest "$A/AndroidManifest.xml" --java "$T/gen" \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$CODE" --version-name "$V" "$T/res.zip"
javac -nowarn -source 8 -target 8 -classpath "$JAR" -d "$T/classes" $(find "$A/java" "$T/gen" -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$T/dex" $(find "$T/classes" -name '*.class')
cp "$T/dex/classes.dex" "$T/root/"
(cd "$T/root" && zip -qr "$T/base.apk" classes.dex lib)
"$BT/zipalign" -f -p 4 "$T/base.apk" "$T/aligned.apk"
"$BT/apksigner" sign --ks "$ANDROID_KEYSTORE" --ks-type PKCS12 --ks-key-alias roomcast \
  --ks-pass env:ANDROID_KEYSTORE_PASSWORD --out "$OUT" "$T/aligned.apk"
rm -f "$OUT.idsig"
"$BT/apksigner" verify "$OUT"
ls -lh "$OUT"
