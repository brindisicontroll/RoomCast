#!/usr/bin/env bash
# Testo di un rilascio: livello (letto dalle app), note in due lingue, tabella dei file.
#   LEVEL=fix NOTES_IT=... NOTES_EN=... scripts/notes.sh
set -euo pipefail
level="${LEVEL:-fix}"
case "$level" in breaking|hotfix|fix|feature) ;; *) echo "livello non valido: $level" >&2; exit 1 ;; esac
printf '<!-- roomcast:level=%s -->\n' "$level"
if [ -n "${NOTES_IT:-}" ]; then printf '### Novità\n%s\n\n' "$NOTES_IT"; fi
if [ -n "${NOTES_EN:-}" ]; then printf '### What\x27s new\n%s\n\n' "$NOTES_EN"; fi
cat "$(dirname "$0")/../docs/release-notes.md"
