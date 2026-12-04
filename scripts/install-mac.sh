#!/usr/bin/env bash
# Music Rec for macOS: builds the app from source and puts "Music Rec.app" in /Applications, where
# Launchpad, Spotlight and the Dock find it.
#
#   From anywhere (needs git):
#     curl -fsSL https://raw.githubusercontent.com/patelmemail0-sys/music-rec/claude/music-rec-app/scripts/install-mac.sh | bash
#   From a checkout:
#     bun run mac            (or: bash scripts/install-mac.sh)
#     bun run mac:dmg        (--dmg: make a disk image in release/ instead of installing)
#
# The build runs on Bun, or on Node 20+ with npm; when neither is present Bun is installed from bun.sh.
# The app is signed ad hoc (no certificate, nothing sent anywhere): Apple Silicon refuses to run an
# unsigned app, and an ad-hoc signature is enough for an app built on the Mac that runs it.
set -euo pipefail

REPO=https://github.com/patelmemail0-sys/music-rec.git
BRANCH=claude/music-rec-app
MODE=install
[ "${1:-}" = "--dmg" ] && MODE=dmg

if [ "$(uname -s)" != "Darwin" ]; then echo "This installer is for macOS." >&2; exit 1; fi

# 1. The source: this checkout, or a clone in ~/music-rec.
here="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || true)"
if [ -n "$here" ] && [ -f "$here/../package.json" ] && grep -q '"name": "music-rec"' "$here/../package.json"; then
  SRC="$(cd "$here/.." && pwd)"
else
  SRC="$HOME/music-rec"
  if [ -d "$SRC/.git" ]; then
    echo "Updating $SRC"
    git -C "$SRC" fetch --quiet origin "$BRANCH" && git -C "$SRC" checkout --quiet "$BRANCH" && git -C "$SRC" pull --quiet --ff-only origin "$BRANCH"
  else
    echo "Cloning into $SRC"
    git clone --quiet --branch "$BRANCH" "$REPO" "$SRC"
  fi
fi
cd "$SRC"

# 2. A JavaScript runtime.
node_major() { node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }
if command -v bun >/dev/null 2>&1; then
  PM=bun
elif command -v npm >/dev/null 2>&1 && [ "$(node_major)" -ge 20 ]; then
  PM=npm
else
  echo "Installing Bun (https://bun.sh)"
  curl -fsSL https://bun.sh/install | bash
  export PATH="$HOME/.bun/bin:$PATH"
  PM=bun
fi
echo "Building with $PM in $SRC"

# 3. Install, build the web app, wrap it.
$PM install
$PM run build
$PM run pack:mac

APP="$(find release -maxdepth 2 -type d -name 'Music Rec.app' | head -n 1 || true)"
if [ -z "$APP" ]; then echo "electron-builder made no app under release/." >&2; exit 1; fi
codesign --force --deep --sign - "$APP" 2>/dev/null || echo "codesign not available; the app is unsigned"

# 4. A disk image, or the install.
if [ "$MODE" = dmg ]; then
  $PM run pack:dmg -- --prepackaged "$(dirname "$APP")"
  echo "Disk image: $(ls release/*.dmg | head -n 1)"
  exit 0
fi
DEST=/Applications
if [ ! -w "$DEST" ]; then DEST="$HOME/Applications"; mkdir -p "$DEST"; fi
rm -rf "$DEST/Music Rec.app"
ditto "$APP" "$DEST/Music Rec.app"
echo "Installed $DEST/Music Rec.app. It is in Launchpad and Spotlight now."
open "$DEST/Music Rec.app"
