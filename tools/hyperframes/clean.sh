#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

cache_root="${HYPERFRAMES_CACHE_DIR:-$HOME/.cache/hyperframes}"
history_root="${HYPERFRAMES_HISTORY_ROOT:-$cache_root/history}"
project_dir="$(pwd)"

rm -rf out renders .hyperframes
rm -rf "$(node -p 'os.tmpdir()')/hyperframes-extract-cache-$(id -u)"

if [ -d "$history_root" ]; then
  for project_file in "$history_root"/*/project.json; do
    [ -f "$project_file" ] || continue
    if grep -q -F "\"dir\":\"$project_dir\"" "$project_file"; then
      rm -rf "$(dirname "$project_file")"
    fi
  done
fi
