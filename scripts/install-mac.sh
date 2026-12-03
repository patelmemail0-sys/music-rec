#!/usr/bin/env bash
# Copies the app electron-builder just made into /Applications (or ~/Applications when
# /Applications is not writable), so it shows up in Launchpad and Spotlight, then opens it.
set -euo pipefail
cd "$(dirname "$0")/.."
APP="$(find release -maxdepth 2 -type d -name 'Music Rec.app' | head -n 1 || true)"
if [ -z "$APP" ]; then
  echo "No built app found under release/. Run: bun run mac" >&2
  exit 1
fi
DEST=/Applications
if [ ! -w "$DEST" ]; then DEST="$HOME/Applications"; mkdir -p "$DEST"; fi
rm -rf "$DEST/Music Rec.app"
ditto "$APP" "$DEST/Music Rec.app"
echo "Installed: $DEST/Music Rec.app (now in Launchpad and Spotlight)"
open "$DEST/Music Rec.app"
