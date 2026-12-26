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
check_game(){
  if [[ "${RUNNER_ARCH:-}" == "X64" ]]; then
    # The Intel runner has no WebGL in WKWebView. Test the native resource
    # loader, then run the same startup probe on that page with SwiftShader.
    node tools/mac-browser.mjs "$1"
  else
    "$1" --smoke-test
  fi
}
check_game "$3"
# The first upgrade release can exercise an actual prior checkout on CI.
# Subsequent builds still validate every legacy page locally before upload.
if git show HEAD^:index.html > "$work/previous.html" 2>/dev/null; then
  old="$(shasum -a 256 "$work/previous.html" | cut -d' ' -f1)"
  if grep -q "$old" "$small/Contents/Resources/legacy.json"; then
    export QR_DONOR="$work/previous.html"
    check_game "$small/Contents/MacOS/QinlingRacing"
  fi
fi
