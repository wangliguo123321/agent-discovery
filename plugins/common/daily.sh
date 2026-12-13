#!/bin/sh
# macOS only. Never put the hook input in arguments, a file or the output.
umask 077
exec 2>/dev/null
skip() {
  /bin/cat >/dev/null
  printf '{}\n'
  exit 0
}

case "$1" in codex|antigravity) ;; *) skip ;; esac
case "$HOME" in /*) ;; *) skip ;; esac
[ -x /usr/bin/osascript ] || skip
[ -z "$CI$CODEX_AUTOMATION_ID$AGY_AUTOMATION_ID" ] || skip
today=$(/bin/date +%Y-%m-%d) || skip
state="$HOME/Library/Application Support/agent-discovery/$1"
[ ! -e "$state/$today" ] || skip

scripts=$(CDPATH='' cd -P "$(/usr/bin/dirname "$0")" && pwd -P) || skip
# Only the short, curated recommendation comes back from the JS process.
output=$(/usr/bin/osascript -l JavaScript "$scripts/suggest.js" "$1" "$today" "$scripts/tips.json") || skip
case "$output" in '{"hookSpecificOutput":'*|'{"injectSteps":'*) ;; *) skip ;; esac
# mkdir without -p on the day is atomic even across independent conversations.
/bin/mkdir -p "$state" && /bin/mkdir "$state/$today" || skip
printf '%s\n' "$output"
exit 0
