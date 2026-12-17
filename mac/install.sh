#!/bin/sh
# Standalone macOS installer. Version pinned to this website's release.
set -eu
PATH=/usr/bin:/bin:/usr/sbin:/sbin
export PATH
unset CDPATH
umask 077
version=0.11.0
base="https://github.com/wangliguo123321/agent-discovery/releases/download/v$version"
key='unBAVvY5PsppP+Ogwa2HtlMcSh2CrHHFZoeBv2/EGHg='
fail() { printf '%s\n' "$*" >&2; exit 1; }
missing() { [ ! -e "$1" ] && [ ! -L "$1" ]; }
directory() { [ -d "$1" ] && [ ! -L "$1" ]; }
digest() { shasum -a 256 < "$1" | cut -d ' ' -f 1; }
info() { /usr/libexec/PlistBuddy -c "Print :$2" "$1/Contents/Info.plist" 2>/dev/null; }
validate() {
  directory "$1" && [ -x "$1/Contents/MacOS/Yiji" ] &&
    [ ! -L "$1/Contents/MacOS/Yiji" ] &&
    [ "$(info "$1" CFBundleIdentifier)" = app.agent-discovery.daily ] &&
    [ "$(info "$1" CFBundleShortVersionString)" = "$2" ] &&
    codesign --verify --deep --strict "$1" || fail '应用身份或完整性不符，已停止。'
  if [ "$2" = "$version" ]; then
    [ "$(info "$1" SUPublicEDKey)" = "$key" ] &&
      [ "$(info "$1" SURequireSignedFeed)" = true ] ||
      fail '更新公钥或签名要求不匹配，已停止。'
  fi
}
running() { lsof -t "$app/Contents/MacOS/Yiji" >/dev/null 2>&1; }
report() {
  if running; then
    echo "一技之长 v$version 已安装并在运行。请看屏幕顶部的「一技」。"
  else
    echo "一技之长 v$version 已安装，尚未确认启动。请打开 ${app}，若受系统限制可用网页版。"
    return 1
  fi
}

launch() {
  open "$app" || fail '应用已放入个人应用程序目录，但未能启动。可改用网页版。'
  for n in 1 2 3 4 5; do
    if running; then break; fi
    sleep 1
  done
  report
}

[ "$#" = 1 ] || fail '请选择 install、status 或 upgrade。'
case "$1" in install|status|upgrade) action=$1 ;; *) fail '未知操作。' ;; esac
[ "$(uname -s)" = Darwin ] && [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ] &&
  [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 13 ] ||
  fail '需要 Apple 芯片和 macOS 13 或以上。可打开 https://yijizhichang.pages.dev/#today'
[ "$(id -u)" != 0 ] || fail '请以当前用户身份运行，不要使用 sudo。'
case "${HOME:-}" in ''|/|*/|*/../*|*/..|*/./*|*/.) fail '主目录路径无效。' ;; /*) ;; *) exit 2 ;; esac
directory "$HOME" || fail '无法确认当前主目录。'
apps="$HOME/Applications"
app="$apps/一技之长.app"
if ! missing "$apps"; then directory "$apps" || fail '个人应用程序目录异常。'; fi
if ! missing "$app"; then
  directory "$app" || fail '同名文件或链接已存在，保留原件。'
  old=$(info "$app" CFBundleShortVersionString) || fail '无法识别已有应用，保留原件。'
  case "$old" in
    "$version")
      validate "$app" "$version"
      if [ "$action" = install ] && ! running; then launch; else report; fi
      exit 0 ;;
    0.10.0)
      validate "$app" "$old"
      [ "$action" = upgrade ] || fail "检测到 v${old}。请确认是否备份到 ~/.yiji-backup.随机目录/ 并升级到 v${version}。"
      running && fail '请先右键「一技」退出旧版，再继续升级。'
      ;;
    *) fail "检测到其他版本 v${old}，请使用应用内更新，未替换。" ;;
  esac
else
  [ "$action" = install ] || fail '个人应用程序目录中未安装。'
  missing '/Applications/一技之长.app' || fail '系统应用程序目录已有一技之长，请先检查已有版本。'
fi

work=$(mktemp -d "$HOME/.yiji-stage.XXXXXXXX")
backup=''
cleanup() {
  if [ -n "$backup" ] && missing "$app" && directory "$backup/一技之长.app"; then
    mv -n "$backup/一技之长.app" "$app"
  fi
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
cd "$work"
fetch() {
  curl -qfsSL --proto '=https' --proto-redir '=https' --retry 2 --connect-timeout 12 --max-time 100 \
    --max-filesize "$2" "$base/$1" -o "$1" ||
    fail "无法下载 $1，请检查 GitHub 连接或改用网页版。"
}
zip=Yiji-macOS.zip
fetch "$zip.sha256" 1024
fetch "$zip" 52428800
[ "$(cat "$zip.sha256")" = "$(digest "$zip")  $zip" ] || fail '下载校验失败，未安装。'
ditto -x -k "$zip" unpacked
new="$work/unpacked/一技之长.app"
validate "$new" "$version"
if [ "$action" = upgrade ]; then
  validate "$app" "$old"
  running && fail '应用正在运行，请先退出。'
  backup=$(mktemp -d "$HOME/.yiji-backup.XXXXXXXX")
  mv -n "$app" "$backup/一技之长.app"
  printf '已备份到 %s\n' "$backup"
fi
if missing "$apps"; then mkdir "$apps"; fi
directory "$apps" && missing "$app" || fail '目标已变动，停止安装。'
mv -n "$new" "$app"
missing "$new" || fail '应用未能移动到目标位置。'
validate "$app" "$version"
launch
