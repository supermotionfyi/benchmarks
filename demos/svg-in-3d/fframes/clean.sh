#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

tmp="${TMPDIR:-/tmp}"
leftovers=$(ls -d "$tmp"/fframes-* 2>/dev/null || true)
if [[ -n "$leftovers" ]]; then
  echo "$leftovers" | xargs rm -rf
fi
echo "clean: removed fframes' intermediate segment folders (fframes-* in $tmp), which hold encoded pieces of the last renders"
echo "clean: kept build/ (compiled program, code caches, the soundtrack WAVs and the downloaded FFmpeg archives) and GPU driver caches"
