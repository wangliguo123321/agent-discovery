#!/bin/sh
# Copy only the three reviewed Markdown files. No dependency installation or hooks.
set -eu
PATH=/usr/bin:/bin
export PATH
unset CDPATH
umask 077

fail() { printf '%s\n' "$*" >&2; exit 1; }
usage() { printf '%s\n' '用法  sh scripts/setup-yiji.sh <codex|antigravity> [--check]' >&2; exit 2; }
case $# in
  1) check=no ;;
  2) [ "$2" = --check ] || usage; check=yes ;;
  *) usage ;;
esac
case $1 in
  codex) host=Codex; set -- .agents skills ;;
  antigravity) host=Antigravity; set -- .gemini config skills ;;
  *) usage ;;
esac

plain_dir() { [ ! -L "$1" ] && [ -d "$1" ]; }
plain_file() { [ ! -L "$1" ] && [ -f "$1" ] && [ -s "$1" ]; }
absent() { [ ! -L "$1" ] && [ ! -e "$1" ]; }
same() { plain_file "$2" && cmp -s "$1" "$2"; }
conflict() { fail "已有不同内容、符号链接或不完整的目录，已停止，未覆盖 $1"; }
missing() { fail "$host 的一技之长文件尚未齐备。"; }

plain_file "$0" || fail '请从项目原目录运行安装助手。'
scripts=$(dirname "$0")
plain_dir "$scripts" || fail '脚本目录不能是符号链接。'
src=$(cd -P "$scripts/.." && pwd -P)
for part in .agents skills yiji; do
  src="$src/$part"
  plain_dir "$src" || fail '项目缺少技能目录，或目录是符号链接。'
done
plain_dir "$src/references" || fail '项目缺少参考资料目录，或目录是符号链接。'
for file in SKILL.md references/codex.md references/antigravity.md; do
  plain_file "$src/$file" || fail "项目文件缺失、为空或为链接，无法安装 $file"
  LC_ALL=C tr -d '\000' < "$src/$file" | cmp -s - "$src/$file" || fail "不是纯文本文件 $file"
done

# Validate each level before creating its child. --check never creates directories.
case ${HOME-} in
  ''|/|*/|*/../*|*/./*|*/..|*/.) fail '需要有效的用户主目录。' ;;
  /*) ;;
  *) fail '用户主目录必须是绝对路径。' ;;
esac
plain_dir "$HOME" || fail '用户主目录不可用或是符号链接。'
base=$HOME
for part do
  base="$base/$part"
  if absent "$base"; then
    [ "$check" = no ] || missing
    mkdir "$base" 2>/dev/null || plain_dir "$base" || fail "无法创建目录 $base"
  fi
  plain_dir "$base" || conflict "$base"
done

dest="$base/yiji"
complete() {
  plain_dir "$dest" && same "$src/SKILL.md" "$dest/SKILL.md" &&
    plain_dir "$dest/references" &&
    same "$src/references/codex.md" "$dest/references/codex.md" &&
    same "$src/references/antigravity.md" "$dest/references/antigravity.md"
}
verified() {
  printf '%s\n' "$host 的一技之长已核对，三份文件一致。尚未验证客户端加载。"
  exit 0
}

if absent "$dest"; then
  [ "$check" = no ] || missing
  parent=$base
  item=yiji
else
  plain_dir "$dest" && same "$src/SKILL.md" "$dest/SKILL.md" || conflict "$dest"
  if ! absent "$dest/references"; then
    complete && verified
    conflict "$dest/references"
  fi
  [ "$check" = no ] || missing
  # A matching standalone skill needs just its two references.
  parent=$dest
  item=references
fi

# Stage on the destination volume and rename a complete directory into its parent.
# Passing the parent (not the target) to mv prevents accidental directory nesting.
stage=$(mktemp -d "$base/.yiji-setup.XXXXXXXX") || fail '无法创建安装暂存目录。'
holder=$stage
if [ "$item" = yiji ]; then holder="$stage/yiji"; fi
refs="$holder/references"
cleanup() {
  # Remove only the files we staged, even after a failed copy.
  if plain_dir "$stage" && plain_dir "$holder"; then
    if plain_dir "$refs"; then
      rm -f "$refs/codex.md" "$refs/antigravity.md"
      rmdir "$refs" 2>/dev/null || :
    fi
    if [ "$item" = yiji ]; then
      rm -f "$holder/SKILL.md"
      rmdir "$holder" 2>/dev/null || :
    fi
  fi
  rmdir "$stage" 2>/dev/null || :
}
trap cleanup EXIT
trap 'exit 1' INT TERM HUP
if [ "$item" = yiji ]; then
  mkdir "$holder"
  cat "$src/SKILL.md" > "$holder/SKILL.md"
  same "$src/SKILL.md" "$holder/SKILL.md" || fail '技能内容复制校验失败。'
fi
mkdir "$refs"
for file in codex.md antigravity.md; do
  cat "$src/references/$file" > "$refs/$file"
  same "$src/references/$file" "$refs/$file" || fail '参考资料复制校验失败。'
done
plain_dir "$parent" || conflict "$parent"
if absent "$parent/$item"; then
  mv -n "$stage/$item" "$parent/" || complete || fail '未能安装，请核对目录权限和现有内容。'
fi
complete || conflict "$dest"
verified
