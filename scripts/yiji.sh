#!/bin/sh
# macOS personal skill only. No sudo, startup jobs, hooks, analytics or remote code execution.
set -eu
PATH=/usr/bin:/bin
export PATH
unset CDPATH
umask 077
die() { printf '%s\n' "$*" >&2; exit 1; }
directory() { [ ! -L "$1" ] && [ -d "$1" ]; }
missing() { [ ! -L "$1" ] && [ ! -e "$1" ]; }
plain() { [ ! -L "$1" ] && [ -f "$1" ] && [ -s "$1" ]; }
digest() { shasum -a 256 < "$1" | cut -d ' ' -f 1; }
matches() { plain "$1" && [ "$(digest "$1")" = "$2" ]; }
conflict() { die '发现本地修改、未知文件或链接。已保留原件，停止安装。请先检查差异。'; }
host=${1:-}
op=${2:-}
case "$host" in
  codex) path='.agents skills' ;;
  antigravity) path='.gemini config skills' ;;
  *) die '请选择 codex 或 antigravity。' ;;
esac
case "$op" in
  install|reminders) mode=${3:-manual}; [ "$#" -le 4 ] || exit 2 ;;
  apply) mode=${4:-}; [ "$#" -ge 3 ] && [ "$#" -le 4 ] || exit 2 ;;
  status|due|check) mode=''; [ "$#" = 2 ] || exit 2 ;;
  *) die '可用操作 install、check、due、apply、status、reminders。' ;;
esac
if [ "$op" = install ] && [ "$mode" = keep ]; then mode=''; fi
case "$mode" in weekly|manual|'') ;; *) die '仅支持 weekly 或 manual。' ;; esac
case "${HOME:-}" in ''|/|*/|*/../*|*/./*|*/..|*/.) die '无效主目录。' ;; /*) ;; *) exit 2 ;; esac
directory "$HOME" || conflict
root=$HOME
for part in $path; do
  root="$root/$part"
  if missing "$root"; then
    [ "$op" = install ] || die '尚未安装一技之长。'
    mkdir "$root" || exit 1
  fi
  directory "$root" || conflict
done
dest="$root/yiji"
site='https://yijizhichang.pages.dev/yiji'
lock="$root/.yiji-update.lock"
work=''
backup=''
moving=0
cleanup() {
  if [ "$moving" = 1 ] && missing "$dest" && directory "$backup/yiji"; then
    mv -n "$backup/yiji" "$root/" || printf '请从 %s 恢复旧版。\n' "$backup" >&2
  fi
  if [ -n "$work" ] && directory "$work"; then rm -rf "$work"; fi
  rmdir "$lock" 2>/dev/null || :
}
now=$(date +%s)
check_due() {
  directory "$dest" && plain "$dest/.mode" && [ "$(cat "$dest/.mode")" = weekly ] || exit 0
  plain "$dest/.checked" || conflict
  prior=$(cat "$dest/.checked")
  case "$prior" in ''|*[!0-9]*|0[0-9]*) conflict ;; esac
  [ "${#prior}" -le 12 ] || conflict
  if [ "$((now-prior))" -lt 604800 ]; then exit 0; fi
}
# Stay read-only between checks. Repeat under the lock in case another session checked first.
if [ "$op" = due ]; then check_due; fi
mkdir "$lock" 2>/dev/null || die '另一次操作未结束，请稍后重试。'
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
if [ "$op" = due ]; then check_due; fi
work=$(mktemp -d "$root/.yiji-work.XXXXXXXX")

manifest() {
  plain "$1" && [ "$(wc -c < "$1")" -le 300 ] &&
    [ "$(wc -l < "$1")" -eq 1 ] &&
    grep -Eq '^1 [0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6} [1-9][0-9]{0,8}( [0-9a-f]{64}){3}$' "$1" &&
    [ "$(tail -c 1 "$1" | wc -l)" -eq 1 ] || die '版本清单无效，已停止。'
  read -r format version revision skill ag codex < "$1"
}
verify() {
  directory "$1" && directory "$1/references" || conflict
  manifest "$1/.manifest"
  matches "$1/SKILL.md" "$skill" && matches "$1/references/antigravity.md" "$ag" &&
    matches "$1/references/codex.md" "$codex" || conflict
  plain "$1/.runtime" && matches "$1/update.sh" "$(cat "$1/.runtime")" || conflict
  plain "$1/.mode" && grep -Exq 'manual|weekly' "$1/.mode" || conflict
  plain "$1/.checked" && grep -Exq '[0-9]{1,12}' "$1/.checked" || conflict
  [ "$(find "$1" -mindepth 1 -print | wc -l)" -eq 9 ] || conflict
}
inspect() {
  kind=missing
  if missing "$dest"; then return; fi
  directory "$dest" || conflict
  if ! missing "$dest/.manifest"; then
    verify "$dest"
    kind=managed
    return
  fi
  # Recognize the two shipped offline/lite texts, never a modified local copy.
  matches "$dest/SKILL.md" 23604ceffcf9c8124d536a1d02dd044891e0991aba06f01373d8d92eff5be756 ||
    matches "$dest/SKILL.md" de61919d36bacbf6326844db10df0fa3da9f67d1a14c1475e289185207702bd7 || conflict
  count=$(find "$dest" -mindepth 1 -print | wc -l)
  if [ "$count" -eq 1 ]; then kind=lite; return; fi
  [ "$count" -eq 4 ] && directory "$dest/references" || conflict
  for name in antigravity codex; do plain "$dest/references/$name.md" || conflict; done
  case "$(digest "$dest/references/antigravity.md"):$(digest "$dest/references/codex.md")" in
    1b4c61ff1e315c5200441efcf764f39c7935a36a75ee6f119296bbb1970bfbee:fcd425a01bdc8558485e3ceec1492b2b09690812a70b9248ccbffd2778d65a54|\
    4878cca1d4bfd351a2e3845e10b37d9600717dad51e1e831f1d698acc3bb62bb:ac73a4d275db8781e26be651e132cce4c7dfad2e8774e047afbc5279796b219b) kind=legacy ;;
    *) conflict ;;
  esac
}
fetch() {
  /usr/bin/curl -q -fsS --proto '=https' --connect-timeout 4 --max-time 15 --max-filesize "$3" -o "$2" "$site/$1" ||
    die '无法取得可信更新。现有文件保持不变，请联网后重试。'
  plain "$2" && [ "$(wc -c < "$2")" -le "$3" ] || die '下载不完整或超出大小限制。'
}
record() { printf '%s\n' "$2" > "$work/value" && mv -f "$work/value" "$dest/$1"; }
show() {
  printf '文件已核验：%s v%s，第 %s 期，含 Antigravity 和 Codex 两本手册。检查方式 %s。尚未验证宿主加载。\n' "$host" "$version" "$revision" "$(cat "$dest/.mode")"
}
inspect
old=$kind
previous=manual
case "$kind" in
  managed)
    current=$(digest "$dest/.manifest")
    oldversion=$version
    oldrevision=$revision
    previous=$(cat "$dest/.mode")
    case "$op" in
      status) show; exit 0 ;;
      reminders) [ "$#" = 3 ] || exit 2; record .mode "$mode"; show; exit 0 ;;
      due) [ "$previous" = weekly ] || exit 0; record .checked "$now" ;;
    esac ;;
  *)
    case "$op" in
      status|due|reminders) die '尚未接入完整版，请用网站的专属接入请求。' ;;
      apply) [ "$kind" != missing ] || die '原版已移走，请重新检查。' ;;
    esac ;;
esac
mode=${mode:-$previous}
fetch manifest.txt "$work/manifest" 300
manifest "$work/manifest"
target=$(digest "$work/manifest")
if [ "$op" = apply ]; then
  [ "$target" = "$3" ] || die '待更新版本已经变化。请重新检查并确认。'
elif [ "$op" = install ] && [ "$#" = 4 ]; then
  [ "$target" = "$4" ] || die '网站已更新。请刷新接入页后重新复制。'
fi
if [ "$kind" = managed ]; then
  if [ "$target" = "$current" ]; then
    if [ "$op" = install ] && [ "$#" -ge 3 ] && [ "$mode" != "$previous" ]; then
      record .mode "$mode"
    fi
    [ "$op" = due ] || show
    exit 0
  fi
  [ "$revision" -ge "$oldrevision" ] && awk -v a="$oldversion" -v b="$version" -v r="$revision" -v p="$oldrevision" '
    BEGIN{split(a,x,"[.]");split(b,y,"[.]");for(i=1;i<=3;i++)if(x[i]+0!=y[i]+0)exit !(y[i]+0>x[i]+0);exit !(r>p)}' ||
    die '版本倒退或同版内容冲突，已保留原版。'
fi
if [ "$op" != apply ] && { [ "$op" != install ] || [ "$kind" != missing ]; }; then
  case "$kind" in
    managed) printf '现有 v%s 第 %s 期。' "$oldversion" "$oldrevision" ;;
    lite) printf '现有精简版缺少两本手册。' ;;
    legacy) printf '现有离线版未接入更新。' ;;
    *) printf '尚未安装。' ;;
  esac
  printf '可更新到 v%s 第 %s 期。将备份原版并更新 yiji 技能与两本手册，检查方式 %s。请先征得用户同意。\n' "$version" "$revision" "$mode"
  printf '确认标识 %s\n' "$target"
  exit 0
fi
next="$work/yiji"
mkdir -p "$next/references"
fetch SKILL.md "$next/SKILL.md" 65536
for name in antigravity codex; do fetch "$name.md" "$next/references/$name.md" 1048576; done
grep -qx 'name: yiji' "$next/SKILL.md" || die '技能名称不匹配。'
grep -q "^# Antigravity · 第 $revision 期 · " "$next/references/antigravity.md" &&
  grep -q "^# Codex · 第 $revision 期 · " "$next/references/codex.md" || die '手册期号不一致。'
# Only the initially inspected local helper can run. No downloaded replacement scripts.
if [ "$old" = managed ]; then cp "$dest/update.sh" "$next/update.sh"; else cp "$0" "$next/update.sh"; fi
digest "$next/update.sh" > "$next/.runtime"
printf '%s\n' "$mode" > "$next/.mode"
printf '%s\n' "$now" > "$next/.checked"
cp "$work/manifest" "$next/.manifest"
verify "$next"
inspect
[ "$kind" = "$old" ] || conflict
if [ "$old" = managed ]; then [ "$current" = "$(digest "$dest/.manifest")" ] || conflict; fi
if [ "$old" != missing ]; then
  backup=$(mktemp -d "$HOME/.yiji-backup-$host.XXXXXXXX")
  moving=1
  mv -n "$dest" "$backup/yiji"
  printf '旧版备份 %s/yiji\n' "$backup"
fi
missing "$dest" || conflict
mv -n "$next" "$root/"
missing "$next" || conflict
matches "$dest/.manifest" "$target" || conflict
moving=0
verify "$dest"
show
