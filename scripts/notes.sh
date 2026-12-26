#!/usr/bin/env bash
# Testo di un rilascio. Le app già installate lo mostrano così com'è (tolti i commenti):
# niente titoli Markdown né tabelle. I commenti dicono il livello e dove comincia ogni lingua.
#   LEVEL=fix NOTES_IT=... NOTES_EN=... scripts/notes.sh
set -euo pipefail
level="${LEVEL:-fix}"
case "$level" in breaking|hotfix|fix|feature) ;; *) echo "livello non valido: $level" >&2; exit 1 ;; esac
printf '<!-- roomcast:level=%s -->\n' "$level"
if [ -n "${NOTES_IT:-}" ]; then printf '<!-- roomcast:it -->\n%s\n\n' "$NOTES_IT"; fi
if [ -n "${NOTES_EN:-}" ]; then printf '<!-- roomcast:en -->\n%s\n' "$NOTES_EN"; fi
