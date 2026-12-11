#!/usr/bin/env bash
# vendor ssr-kit into a consumer project: scripts/vendor.sh <dir>
# e.g. scripts/vendor.sh ~/workspace/vercel-apps/daily/api/_ssr
# vercel only ships the project directory, so the kit travels as
# identical copies. re-run after kit changes; never edit a vendored
# copy in place (that's a fork with extra steps).
set -euo pipefail
DEST="${1:?usage: vendor.sh <project>/api/_ssr}"
SRC="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$DEST"
cp "$SRC"/lib/html.js "$SRC"/lib/router.js "$SRC"/lib/fetch.js "$DEST"/
echo "vendored ssr-kit -> $DEST ($(ls "$DEST" | tr '\n' ' '))"
