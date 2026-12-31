#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
for demo in arm svg-in-3d neon-triangle; do
  "$root/demos/$demo/fframes/clean.sh"
done
