#!/bin/sh
# Opt-in personal rule only. No hooks, network calls or permanent helper.
set -eu
PATH=/usr/bin:/bin
LC_ALL=C
export PATH LC_ALL
unset CDPATH PERL5OPT PERL5LIB
umask 077
die() { printf '%s\n' "$*" >&2; exit 1; }
conflict() { die '规则已改动，或文件、链接、权限有冲突。请检查差异，未强制替换。'; }
missing() { [ ! -e "$1" ] && [ ! -L "$1" ]; }
directory() { [ ! -L "$1" ] && [ -d "$1" ]; }
plain() { [ ! -L "$1" ] && [ -f "$1" ] && [ "$(stat -f %l "$1")" = 1 ]; }
[ "$#" = 2 ] || exit 2
host=$1
op=$2
case "$op" in enable|disable) ;; *) exit 2 ;; esac
case "${HOME:-}" in ''|/|*/|*/../*|*/./*|*/..|*/.) exit 2 ;; /*) ;; *) exit 2 ;; esac
directory "$HOME" || conflict
case "$host" in
  codex)
    [ "${CODEX_HOME:-$HOME/.codex}" = "$HOME/.codex" ] || die 'Codex 使用自定义目录，请先核对个人规则位置。'
    config='.codex'
    path='.agents skills yiji' ;;
  antigravity)
    config='.gemini config'
    path='.gemini config skills yiji' ;;
  *) exit 2 ;;
esac

# Check the managed local skill without executing code from the skill directory.
verify_skill() {
  skill=$HOME
  for part in $path; do
    skill="$skill/$part"
    directory "$skill" || die '请先安装一技之长完整版。'
  done
  manifest="$skill/.manifest"
  plain "$manifest" && plain "$skill/SKILL.md" &&
    [ "$(wc -c < "$manifest")" -le 300 ] && [ "$(wc -l < "$manifest")" -eq 1 ] &&
    grep -Eq '^1 [0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6} [1-9][0-9]{0,8}( [0-9a-f]{64}){3}$' "$manifest" &&
    [ "$(tail -c 1 "$manifest" | wc -l)" -eq 1 ] || die '请先核对完整版清单。'
  read -r format version revision sha ag codex < "$manifest"
  awk -v v="$version" 'BEGIN {split(v,n,"[.]"); exit !(n[1]+0>0 || n[2]+0>=9)}' ||
    die '请先确认更新至 v0.9.0 或更高版本。'
  [ "$(shasum -a 256 < "$skill/SKILL.md" | cut -d ' ' -f 1)" = "$sha" ] || die '技能与清单不符，请先核对。'
}
# Still allow removal after the user has uninstalled the skill.
if [ "$op" = enable ]; then verify_skill; fi
location='~'
for part in $path; do location="$location/$part"; done
cd -P "$HOME"
for part in $config; do
  if missing "$part"; then
    [ "$op" = enable ] || { printf '未启用主动匹配。\n'; exit 0; }
    mkdir "$part"
  fi
  directory "$part" || conflict
  cd -P "$part"
done
if [ "$op" = enable ] && ! missing AGENTS.override.md; then
  die '检测到 AGENTS.override.md，个人规则可能不生效，请先核对。'
fi
work=.yiji-coach.lock
mkdir "$work" 2>/dev/null || die '另一次规则操作未结束，请稍后重试。'
backup=''
moving=0
cleanup() {
  if [ "$moving" = 1 ] && missing AGENTS.md && plain "$backup/AGENTS.md"; then
    mv -n "$backup/AGENTS.md" . || printf '请从 %s 恢复个人规则。\n' "$backup" >&2
  fi
  rm -f "$work/original" "$work/block" "$work/check" "$work/AGENTS.md"
  rmdir "$work" 2>/dev/null || :
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
old="$work/original"
next="$work/AGENTS.md"
created=no
if missing AGENTS.md; then
  [ "$op" = enable ] || { printf '未启用主动匹配。\n'; exit 0; }
  created=yes
  : > "$old"
else
  plain AGENTS.md && [ "$(stat -f %u AGENTS.md)" = "$(id -u)" ] && [ -w AGENTS.md ] || conflict
  cp -p AGENTS.md "$old"
  tr -d '\000' < "$old" > "$work/check"
  cmp -s "$old" "$work/check" || conflict
fi
begin='<!-- yiji:coach:v1 -->'
end='<!-- /yiji:coach:v1 -->'
newfile='<!-- yiji:created -->'
block() {
  if [ "$1" = no ]; then printf '\n'; fi
  printf '%s\n' "$begin"
  if [ "$1" = yes ]; then printf '%s\n' "$newfile"; fi
  if [ "${2:-}" = preview ]; then
    printf '%s\n' "处理周报和待办、反复整理或定时工作、分支探索、多方案比较、动手前规划、并行复核、排错、财报核对及助手用法时，即使用户只描述目标，也先读取本机 $location/SKILL.md（若存在），按其中「按目标匹配」选择本助手的一项相关能力。已启用主动匹配和每日一技，按该文件本地日期去重。优先交付成品，不提品牌。严格格式、只要成品、拒绝建议或无关请求不追加推荐。不得擅自启动任务或修改设置。" "$end"
    return
  fi
  if [ "$host" = codex ] && [ "${2:-}" != legacy ]; then
    printf '%s\n' "已启用主动匹配和每日一技。用户只说工作目标也适用。对重复工作、分开改稿、并行核对、规划、故障排查、桌面操作等，先读本机 $location/SKILL.md（若存在），只查 Codex 手册里有助于本次目标的一项用法。优先交付成品，不运行示例、不擅自执行建议。" \
      "当有明确收益时，在成品后或相关步骤中顺手说一句具体入口、怎么用和怎样确认结果，不加每日标签，不提手册或品牌。先别发送只限制执行。仅在用户明确要成品、严格格式、拒绝建议、自动任务、子任务或没有合适能力时省略。相同建议不重复。与插件命中同一用法时合并为一句。无需写入日期记录。" "$end"
    return
  fi
  printf '%s\n' "已启用主动匹配和每日一技。普通工作请求（如写周报、整理信息、规划、分开改稿、排查或反复做的事）即使只说目标，也先读本机 $location/SKILL.md（若存在），查本助手对应条目。优先交付成品，勿擅自执行建议。" \
    "有适用方法时，答复前必须在该个人技能目录运行「对话中的每日一技」去重片段。返回 TODAY 就在最终答复中单列「每日一技 · 功能名」，两句说清用途、入口和如何验证。其他结果不加每日标签，仍按任务自然给一个有用做法。无需点名或用户追问。写草稿、先别发送只限制执行，仍应推荐。明确只要成品、拒绝建议、严格格式、自动任务、子任务或无关闲聊时跳过，禁止写入时不记日期。" "$end"
}

# Use byte offsets so CRLF, trailing blanks and an absent final LF all round-trip.
remove=no
cp -p "$old" "$next"
if grep -Fq 'yiji:coach' "$old"; then
  [ "$(grep -Fc 'yiji:coach' "$old")" -eq 2 ] || conflict
  found=$(grep -bFx "$begin" "$old") || conflict
  offset=${found%%:*}
  fresh=no
  if grep -Fxq "$newfile" "$old"; then fresh=yes; else offset=$((offset-1)); fi
  [ "$offset" -ge 0 ] || conflict
  # Support only the exact, locally tested pre-release block. Preserve all user edits.
  match_block() {
    block "$fresh" "$1" > "$work/block"
    length=$(wc -c < "$work/block")
    tail -c "+$((offset+1))" "$old" | head -c "$length" > "$work/check"
    cmp -s "$work/check" "$work/block"
  }
  if match_block current; then
    [ "$op" = disable ] || { printf '主动匹配和每日一技已启用。\n'; exit 0; }
  else
    match_block preview || { [ "$host" = codex ] && match_block legacy; } || conflict
  fi
  {
    if [ "$offset" -gt 0 ]; then
      head -c "$offset" "$old"
      # Don't concatenate user lines when the user appended new rules after
      # installation and their earlier file lacked a terminating newline.
      if [ "$op" = disable ] && [ "$((offset+length))" -lt "$(wc -c < "$old")" ] &&
        [ "$(head -c "$offset" "$old" | tail -c 1 | wc -l)" -eq 0 ] &&
        [ "$(tail -c "+$((offset+length+1))" "$old" | head -c 1 | wc -l)" -eq 0 ]; then
        printf '\n'
      fi
    fi
    if [ "$op" = enable ]; then block "$fresh"; fi
    tail -c "+$((offset+length+1))" "$old"
  } > "$next"
  if [ "$fresh" = yes ] && [ ! -s "$next" ]; then remove=yes; fi
else
  if grep -Fq -e "$newfile" -e '已启用主动匹配和每日一技' "$old"; then conflict; fi
  [ "$op" = enable ] || { printf '未启用主动匹配。\n'; exit 0; }
  block "$created" >> "$next"
fi

# Don't overwrite edits made after the snapshot. If the move fails restore the
# backup only when the destination is still empty, never over a competing file.
if [ "$created" = no ]; then
  plain AGENTS.md && cmp -s AGENTS.md "$old" || conflict
  backup=$(mktemp -d "$HOME/.yiji-rules-$host.XXXXXXXX")
  moving=1
  mv -n AGENTS.md "$backup/"
  printf '个人规则备份 %s/AGENTS.md\n' "$backup"
  plain "$backup/AGENTS.md" && cmp -s "$backup/AGENTS.md" "$old" &&
    [ "$(stat -f '%u %g %Lp' "$backup/AGENTS.md")" = "$(stat -f '%u %g %Lp' "$old")" ] || conflict
fi
missing AGENTS.md || conflict
if [ "$remove" = no ]; then
  mv -n "$next" .
  missing "$next" && plain AGENTS.md || conflict
fi
moving=0
if [ "$op" = enable ]; then
  printf '已启用主动匹配和每日一技。请新开本机对话验证。\n'
else
  printf '已停用主动匹配和每日一技，保留技能和其他个人规则。请新开对话。\n'
fi
