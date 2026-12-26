#!/bin/bash
# Run from a clean checkout on macOS. Package the same offline build as HTML.
set -euo pipefail
cd "$(dirname "$0")/.."
work="$(mktemp -d "${TMPDIR:-/tmp}/qinling.XXXXXXXX")"
stage="$work/stage"
app="$stage/Qinling Racing.app"
resources="$app/Contents/Resources"
bin="$app/Contents/MacOS/QinlingRacing"
plist="$app/Contents/Info.plist"
icons="$work/AppIcon.iconset"
mkdir -p "$resources" "$app/Contents/MacOS" "$icons" dist
version="$(plutil -extract version raw -o - package.json)"
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
cp native/mac/Info.plist "$plist"
for k in CFBundleVersion CFBundleShortVersionString; do
  plutil -replace "$k" -string "$version" "$plist"
done
cp index.html "$resources/index.html"
cp native/mac/release.cer "$resources/"
digest="$(shasum -a 256 index.html | cut -d' ' -f1)"
plutil -insert QRDigest -string "$digest" "$plist"
plutil -insert QRSize -integer "$(stat -f %z index.html)" "$plist"
plutil -lint "$plist"
for n in 16 32 128 256 512; do
  for scale in 1 2; do
    suffix=""
    if [ "$scale" -eq 2 ]; then suffix="@2x"; fi
    sips -z "$((n*scale))" "$((n*scale))" native/mac/icon.png --out "$icons/icon_${n}x${n}${suffix}.png" >/dev/null
  done
done
iconutil -c icns -o "$resources/AppIcon.icns" "$icons"
xcrun clang -arch x86_64 -arch arm64 -mmacosx-version-min=13.0 -O2 -fobjc-arc -Wall \
  -framework Foundation -framework AppKit -framework WebKit -framework Security \
  -framework UniformTypeIdentifiers -lz native/mac/{main,Patch,Updates}.m -o "$bin"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --deep --strict --verbose=2 "$app"
lipo "$bin" -verify_arch arm64 x86_64
pkgbuild --analyze --root "$stage" "$work/components.plist"
/usr/libexec/PlistBuddy -c 'Set :0:BundleIsRelocatable false' "$work/components.plist"
pkg=dist/Qinling-macOS-Universal.pkg
pkgbuild --root "$stage" --component-plist "$work/components.plist" --install-location /Applications \
  --identifier io.github.orDrink.QinlingRacing.pkg --version "$version" --ownership recommended "$pkg"
pkgutil --expand-full "$pkg" "$work/checked"
checked="$work/checked/Payload/Qinling Racing.app"
codesign --verify --strict --deep "$checked"
cmp index.html "$checked/Contents/Resources/index.html"
lipo "$checked/Contents/MacOS/QinlingRacing" -archs
shasum -a 256 "$pkg" index.html > dist/mac-checksums.txt
# Also package a small, separately signed app for the Mac releases that
# pre-date the in-game updater. Never alter the full installer payload.
small="$work/upgrade/Qinling Racing.app"
mkdir -p "$small/Contents/MacOS" "$small/Contents/Resources"
cp "$bin" "$small/Contents/MacOS/"
cp "$plist" "$small/Contents/"
cp "$resources/AppIcon.icns" "$resources/release.cer" "$small/Contents/Resources/"
node tools/mac-seed.mjs "$small/Contents/Resources"
codesign --force --sign - --timestamp=none "$small"
codesign --verify --deep --strict "$small"
zip=dist/Qinling-macOS-Upgrade.zip
ditto -c -k --keepParent "$small" "$zip"
shasum -a 256 "$zip" >> dist/mac-checksums.txt
cat dist/mac-checksums.txt
if [[ "${1:-}" == "--test" ]]; then
  exe="$checked/Contents/MacOS/QinlingRacing"
  echo "Testing packaged app on $(uname -m)"
  "$exe" --smoke-test
  bash tools/mac-test.sh "$work" "$small"
fi
