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
v=$(node -p 'require(process.argv[1]).version' "$src/../package.json")
build=$(node -e 'const v=process.argv[1].split(".");if(v.length!==3||v.some(n=>!/^(0|[1-9][0-9]{0,2})$/.test(n)))process.exit(1);console.log(v.reduce((b,n)=>1000*b+Number(n),0))' "$v")
public=$(cat "$src/SparklePublicKey.txt")
printf '%s\n' "$public" | grep -Eq '^[a-zA-Z0-9+/]{43}=$'
mkdir -p "$temp/sdk" "$app/Contents/Frameworks"
"$src/sparkle.sh" "$temp/sdk"
ditto "$temp/sdk/Sparkle.framework" "$app/Contents/Frameworks/Sparkle.framework"
cp "$temp/sdk/LICENSE" "$app/Contents/Resources/Sparkle-LICENSE.txt"
cat > "$app/Contents/Info.plist" <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleExecutable</key><string>Yiji</string>
  <key>CFBundleIconFile</key><string>Yiji.icns</string>
  <key>CFBundleDisplayName</key><string>一技之长</string>
  <key>CFBundleName</key><string>一技之长</string>
  <key>CFBundleIdentifier</key><string>app.agent-discovery.daily</string>
  <key>CFBundleShortVersionString</key><string>$v</string>
  <key>CFBundleVersion</key><string>$build</string>
  <key>SUFeedURL</key><string>https://github.com/wangliguo123321/agent-discovery/releases/latest/download/appcast.xml</string>
  <key>SUPublicEDKey</key><string>$public</string>
  <key>SUVerifyUpdateBeforeExtraction</key><true/>
  <key>SURequireSignedFeed</key><true/>
  <key>SURequireFeedBundleIdentifier</key><true/>
  <key>SUSignedFeedFailureExpirationInterval</key><integer>0</integer>
  <key>SUAllowsKeyRotationBeforeExtraction</key><false/>
  <key>SUAllowsPackageUpdates</key><false/>
  <key>SUEnableAutomaticChecks</key><false/>
  <key>SUAllowsAutomaticUpdates</key><false/>
  <key>SUAutomaticallyUpdate</key><false/>
  <key>SUSendsSystemProfile</key><false/>
  <key>SUScheduledCheckInterval</key><integer>86400</integer>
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
  -F "$app/Contents/Frameworks" -framework Sparkle -Xlinker -rpath -Xlinker @executable_path/../Frameworks \
  "$src/PopoverWatch.swift" "$src/LoginItem.swift" "$src/Today.swift" "$src/SoftwareUpdates.swift" "$src/main.swift" -o "$app/Contents/MacOS/Yiji"
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
mv "$app" "$out"
printf '%s\n' "$out"
