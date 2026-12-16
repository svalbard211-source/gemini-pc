#!/bin/sh
# Gemini PC - launcher for Linux.
# Working folder: your Documents folder (or your home folder). To use another one, set WORK_DIR below
# (example: WORK_DIR="$HOME/Projects/site"). Other options: node bin/gemini-pc.js --help
WORK_DIR=""

HERE="$(cd "$(dirname "$0")" && pwd)"
PATH="$PATH:$HOME/.local/bin"
# Documents folder as set for this desktop (its name depends on the language), else ~/Documents, else ~.
if [ -z "$WORK_DIR" ] && command -v xdg-user-dir >/dev/null 2>&1; then
  d="$(xdg-user-dir DOCUMENTS 2>/dev/null)"
  if [ -n "$d" ] && [ "$d" != "$HOME" ] && [ -d "$d" ]; then WORK_DIR="$d"; fi
fi
if [ -z "$WORK_DIR" ]; then if [ -d "$HOME/Documents" ]; then WORK_DIR="$HOME/Documents"; else WORK_DIR="$HOME"; fi; fi

if ! command -v node >/dev/null 2>&1; then
  echo
  echo "  Node.js est introuvable. Installez-le depuis https://nodejs.org puis relancez ce fichier."
  echo "  Node.js was not found. Install it from https://nodejs.org then run this file again."
  echo
  (xdg-open "https://nodejs.org" >/dev/null 2>&1 &)
  printf "Press Enter to close..."; read -r _
  exit 1
fi

exec node "$HERE/bin/gemini-pc.js" --dir "$WORK_DIR" "$@"
