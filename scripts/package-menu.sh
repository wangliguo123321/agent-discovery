#!/bin/sh
# Run after release:check. The static handbook and existing three asset hashes stay unchanged.
set -eu
test "$(uname -s)" = Darwin
test -f release/github/SHA256SUMS
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node scripts/today.mjs
node scripts/verify-today.mjs
mac/build.sh artifacts/today/today.html "$tmp"
app="$tmp/一技之长.app"
test "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$app/Contents/Info.plist")" = "$(node -p 'require("./package.json").version')"
frameworks="$app/Contents/Frameworks"
xcrun swiftc -swift-version 6 -F "$frameworks" -framework Sparkle -Xlinker -rpath -Xlinker "$frameworks" mac/Today.swift mac/PopoverWatch.swift mac/SoftwareUpdates.swift mac/smoke.swift -o "$tmp/check"
"$tmp/check" "$app/Contents/Resources/today.html"
ditto -c -k --norsrc --keepParent "$app" "$tmp/Yiji-macOS.zip"
ditto -x -k "$tmp/Yiji-macOS.zip" "$tmp/verify"
codesign --verify --deep --strict "$tmp/verify/一技之长.app"
cmp "$app/Contents/MacOS/Yiji" "$tmp/verify/一技之长.app/Contents/MacOS/Yiji"
cd release/github
test ! -e Yiji-macOS.zip && test ! -e Yiji-macOS.zip.sha256 || exit 1
cp "$tmp/Yiji-macOS.zip" .
shasum -a 256 Yiji-macOS.zip > Yiji-macOS.zip.sha256
shasum -a 256 -c Yiji-macOS.zip.sha256
(cd ../.. && node scripts/verify-menu-install.mjs release/github)
