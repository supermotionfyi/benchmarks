#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

scene="${1:?usage: rebuild.sh <title|cards|effects|footage|long>}"
case "$scene" in title|cards|effects|footage|long) ;; *) echo "unknown scene '$scene'" >&2; exit 2 ;; esac
test -f "compositions/$scene.html"

echo "nothing to rebuild: HyperFrames has no build step; compositions/$scene.html is bundled at the start of every render (the compile stage in the render summary)"
