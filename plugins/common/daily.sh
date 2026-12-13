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
support="$HOME/Library/Application Support"
state="$support/agent-discovery/$1"
for dir in "$HOME/Library" "$support" "$support/agent-discovery" "$state"; do
  [ ! -L "$dir" ] || skip
done
[ ! -e "$state/$today" ] || skip

# The preference is plain data. Never source it or pass its contents in argv.
pref="$state/topic.txt"
[ ! -L "$pref" ] || skip
if [ -e "$pref" ]; then
  [ -f "$pref" ] && [ "$(/usr/bin/stat -f %l "$pref")" = 1 ] || skip
else
  pref=''
fi

scripts=$(CDPATH='' cd -P "$(/usr/bin/dirname "$0")" && pwd -P) || skip
# Only the short, curated recommendation comes back from the JS process.
output=$(/usr/bin/osascript -l JavaScript "$scripts/suggest.js" "$1" "$today" "$scripts/tips.json" "$pref") || skip
case "$output" in '{"hookSpecificOutput":'*|'{"injectSteps":'*) ;; *) skip ;; esac
# mkdir without -p on the day is atomic even across independent conversations.
/bin/mkdir -p "$state" && /bin/mkdir "$state/$today" || skip
printf '%s\n' "$output"
exit 0
