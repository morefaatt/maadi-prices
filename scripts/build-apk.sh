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
# aapt2's --version-code does not override an attribute the manifest already sets,
# so the manifest is stamped per build instead.
VERSION_CODE="${VERSION_CODE:-1}"
VERSION_NAME="${VERSION_NAME:-1.0}"
MANIFEST="$OUT/AndroidManifest.xml"
sed -e "s/android:versionCode=\"[0-9]*\"/android:versionCode=\"$VERSION_CODE\"/" \
    -e "s/android:versionName=\"[^\"]*\"/android:versionName=\"$VERSION_NAME\"/" \
    "$ROOT/app/AndroidManifest.xml" > "$MANIFEST"
grep -o 'android:versionCode="[0-9]*"' "$MANIFEST" | head -1
"$BT/aapt2" link -o "$OUT/base.apk" -I "$AJ" \
  --manifest "$MANIFEST" -R "$OUT/res.zip" -A "$ROOT/app/assets" \
  --java "$OUT/gen" --auto-add-overlay

javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$AJ" -classpath "$AJ" \
  -d "$OUT/classes" \
  "$ROOT/app/src/com/instinct/maadiprices/MainActivity.java" \
  $(find "$OUT/gen" -name 'R.java')

"$BT/d8" --lib "$AJ" --min-api 21 --output "$OUT" $(find "$OUT/classes" -name '*.class')

cd "$OUT"
cp base.apk unsigned.apk
(cd "$OUT" && zip -q -j unsigned.apk classes.dex)

# One signing key for every build, so a new build always installs over the last one.
# In CI it comes from the repo secrets; locally it falls back to a throwaway debug key.
if [ -n "${KEYSTORE_BASE64:-}" ]; then
  KS="$WORK/release.keystore"
  printf '%s' "$KEYSTORE_BASE64" | base64 -d > "$KS"
  STOREPASS="${KEYSTORE_PASSWORD:?KEYSTORE_PASSWORD missing}"
  KEYPASS="${KEY_PASSWORD:-$STOREPASS}"
  ALIAS="${KEY_ALIAS:-maadi}"
else
  KS="$WORK/debug.keystore"
  STOREPASS="android"; KEYPASS="android"; ALIAS="androiddebugkey"
  if [ ! -f "$KS" ]; then
    keytool -genkeypair -keystore "$KS" -storepass "$STOREPASS" -keypass "$KEYPASS" \
      -alias "$ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
      -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
  fi
fi

"$BT/zipalign" -f 4 unsigned.apk aligned.apk
"$BT/apksigner" sign --ks "$KS" --ks-pass "pass:$STOREPASS" --key-pass "pass:$KEYPASS" \
  --ks-key-alias "$ALIAS" --out "$ROOT/maadi-prices.apk" aligned.apk
"$BT/apksigner" verify "$ROOT/maadi-prices.apk"
echo "built $ROOT/maadi-prices.apk"
