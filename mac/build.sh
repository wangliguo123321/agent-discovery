#!/bin/sh
# Build an ad-hoc signed app for this Mac only. No install or login item.
set -eu
[ "$#" -eq 2 ] && [ -f "$1" ] && [ ! -L "$1" ] || {
  echo '用法  mac/build.sh 路径/today.html 输出目录' >&2
  exit 2
}
src=$(CDPATH='' cd -P "$(dirname "$0")" && pwd)
mkdir -p "$2"
out="$2/一技之长.app"
[ ! -e "$out" ] && [ ! -L "$out" ] || { echo "已存在 $out，请使用新的输出目录" >&2; exit 1; }
temp=$(mktemp -d "$2/.daily.XXXXXXXX")
trap 'rm -rf "$temp"' EXIT
app="$temp/一技之长.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
# The native bridge is the only network route. No remote subresources or frames.
LC_ALL=C /usr/bin/sed "s|<head>|<head><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none';\">|" "$1" > "$app/Contents/Resources/today.html"
LC_ALL=C grep -Fq '<head><meta http-equiv="Content-Security-Policy"' "$app/Contents/Resources/today.html" || {
  echo '页面必须有 <head> 标签' >&2; exit 1;
}
cat > "$app/Contents/Info.plist" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleExecutable</key><string>Yiji</string>
  <key>CFBundleIconFile</key><string>Yiji.icns</string>
  <key>CFBundleDisplayName</key><string>一技之长</string>
  <key>CFBundleName</key><string>一技之长</string>
  <key>CFBundleIdentifier</key><string>app.agent-discovery.daily</string>
  <key>CFBundleShortVersionString</key><string>0.10.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
</dict></plist>
XML
mkdir "$temp/Yiji.iconset"
xcrun swift "$src/icon.swift" "$src/../src/brand.svg" "$temp/Yiji.iconset"
iconutil -c icns -o "$app/Contents/Resources/Yiji.icns" "$temp/Yiji.iconset"
xcrun swiftc -swift-version 6 -target "$(uname -m)-apple-macos13.0" -O \
  "$src/Today.swift" "$src/SoftwareUpdates.swift" "$src/main.swift" -o "$app/Contents/MacOS/Yiji"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
mv "$app" "$out"
printf '%s\n' "$out"
