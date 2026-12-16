#!/bin/bash
# Gemini PC - double-click launcher for macOS.
# Working folder: your Documents folder (or your home folder). To use another one, set WORK_DIR below
# (example: WORK_DIR="$HOME/Projects/site"). Other options: node bin/gemini-pc.js --help
WORK_DIR=""

HERE="$(cd "$(dirname "$0")" && pwd)"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin"
if [ -z "$WORK_DIR" ]; then if [ -d "$HOME/Documents" ]; then WORK_DIR="$HOME/Documents"; else WORK_DIR="$HOME"; fi; fi

if ! command -v node >/dev/null 2>&1; then
  echo
  echo "  Node.js est introuvable. Installez-le depuis https://nodejs.org puis relancez ce fichier."
  echo "  Node.js was not found. Install it from https://nodejs.org then run this file again."
  echo
  open "https://nodejs.org"
  read -r -p "Press Enter to close..."
  exit 1
fi

exec node "$HERE/bin/gemini-pc.js" --dir "$WORK_DIR" "$@"
