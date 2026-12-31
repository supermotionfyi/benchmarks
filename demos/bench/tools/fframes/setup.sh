#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
for demo in arm svg-in-3d neon-triangle; do
  (cd "$root/demos/$demo/fframes" && ./setup.sh)
done
