# Embedded verbatim in the managed skill only. No arguments from the conversation.
(
  umask 077
  PATH=/usr/bin:/bin
  case "$HOME" in ''|/|*/|*/../*|*/./*|*/..|*/.) exit ;; /*) ;; *) exit ;; esac
  case "$PWD" in
    "$HOME/.agents/skills/yiji") host=codex; rules="$HOME/.codex" ;;
    "$HOME/.gemini/config/skills/yiji") host=antigravity; rules="$HOME/.gemini/config" ;;
    *) exit ;;
  esac
  [ -z "${CI-}${CODEX_AUTOMATION_ID-}${AGY_AUTOMATION_ID-}" ] && [ "$PWD" = "$(pwd -P)" ] || exit
  [ ! -L "$rules" ] && [ ! -L "$rules/AGENTS.md" ] && [ -f "$rules/AGENTS.md" ] || exit
  grep -qx '<!-- yiji:coach:v1 -->' "$rules/AGENTS.md" && grep -qx '<!-- /yiji:coach:v1 -->' "$rules/AGENTS.md" || exit
  day=$(date +%F) || exit
  d="$HOME"
  for part in Library "Application Support" agent-discovery "$host"; do
    d="$d/$part"
    [ ! -L "$d" ] && { [ -d "$d" ] || mkdir "$d" || [ -d "$d" ]; } || exit
  done
  if mkdir "$d/$day"; then echo TODAY; else echo SKIP; fi
) 2>/dev/null
