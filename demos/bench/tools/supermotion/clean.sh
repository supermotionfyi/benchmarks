#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
"$root/tools/supermotion/clean.sh"
for demo in arm svg-in-3d neon-triangle; do
  rm -rf "$root/demos/$demo/supermotion/.supermotion/cache"
done
