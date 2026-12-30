#!/usr/bin/env bash
# Builds a signed debug APK without Gradle: SDK build-tools + platform + javac + d8 + aapt2 + apksigner.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${WORK:-$ROOT/.build}"
BT_VERSION="34.0.0"
PLATFORM="android-34"
BT_URL="https://dl.google.com/android/repository/build-tools_r34-linux.zip"
PLAT_URL="https://dl.google.com/android/repository/platform-34-ext7_r03.zip"

mkdir -p "$WORK"
cd "$WORK"

if [ ! -x "$WORK/bt/aapt2" ]; then
  curl -sSL -o bt.zip "$BT_URL"
  unzip -q -o bt.zip -d bt
fi
if [ ! -f "$WORK/plat/$PLATFORM/android.jar" ]; then
  curl -sSL -o plat.zip "$PLAT_URL"
  unzip -q -o plat.zip -d plat
fi

BT="$WORK/bt/android-14"
AJ="$WORK/plat/$PLATFORM/android.jar"
OUT="$WORK/out"
rm -rf "$OUT" && mkdir -p "$OUT/classes"

cp "$ROOT/data/data.json" "$ROOT/app/assets/data.json"

"$BT/aapt2" compile --dir "$ROOT/app/res" -o "$OUT/res.zip"
mkdir -p "$OUT/gen"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$AJ" \
  --manifest "$ROOT/app/AndroidManifest.xml" -R "$OUT/res.zip" -A "$ROOT/app/assets" \
  --java "$OUT/gen" --auto-add-overlay

javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$AJ" -classpath "$AJ" \
  -d "$OUT/classes" \
  "$ROOT/app/src/com/instinct/maadiprices/MainActivity.java" \
  $(find "$OUT/gen" -name 'R.java')

"$BT/d8" --lib "$AJ" --min-api 21 --output "$OUT" $(find "$OUT/classes" -name '*.class')

cd "$OUT"
cp base.apk unsigned.apk
(cd "$OUT" && zip -q -j unsigned.apk classes.dex)

KS="$WORK/debug.keystore"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
fi

"$BT/zipalign" -f 4 unsigned.apk aligned.apk
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias androiddebugkey --out "$ROOT/maadi-prices.apk" aligned.apk
"$BT/apksigner" verify "$ROOT/maadi-prices.apk"
echo "built $ROOT/maadi-prices.apk"
