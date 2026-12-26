#!/bin/bash
set -euo pipefail
work="$1"
small="$2"
# Test the production native decoder with an ephemeral fixture identity.
openssl req -x509 -newkey rsa:2048 -nodes -subj /CN=LocalTest -days 1 -keyout "$work/test.key" \
  -outform DER -out "$work/test.cer" 2>/dev/null
node tools/mac-patch.mjs "$work"
xcrun clang -fobjc-arc -Wall -framework Foundation -framework Security -lz \
  native/mac/Patch.m tools/mac-test.m -o "$work/test-patch"
"$work/test-patch" "$work"
# The first upgrade release can exercise an actual prior checkout on CI.
# Subsequent builds still validate every legacy page locally before upload.
if git show HEAD^:index.html > "$work/previous.html" 2>/dev/null; then
  old="$(shasum -a 256 "$work/previous.html" | cut -d' ' -f1)"
  if grep -q "$old" "$small/Contents/Resources/legacy.json"; then
    QR_DONOR="$work/previous.html" "$small/Contents/MacOS/QinlingRacing" --smoke-test
  fi
fi
