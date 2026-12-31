#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "usage: render.sh <arm|svg-in-3d|neon-triangle> <default|tuned> <output.mp4>" >&2
  exit 2
}

[[ $# -eq 3 ]] || usage
scene=$1
track=$2
output=$3
case "$scene" in arm|svg-in-3d|neon-triangle) ;; *) usage ;; esac
case "$track" in default|tuned) ;; *) usage ;; esac

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
exec "$root/tools/hyperframes/demos.sh" "$scene" "$track" "$output"
