#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

usage() {
  echo "usage: touch.sh <title|cards|effects|footage|long>" >&2
  exit 2
}

[[ $# -eq 1 ]] || usage
scene=$1
case "$scene" in
  title) from='fill="#38BDF8"'; to='fill="#38BDF9"' ;;
  cards) from='fill="#1E293B"'; to='fill="#1E293C"' ;;
  effects) from='fill="#FFFFFF1A"'; to='fill="#FFFFFF1B"' ;;
  footage) from='fill="#94A3B8"'; to='fill="#94A3B9"' ;;
  long) from='fill="#FFD23F"'; to='fill="#FFD240"' ;;
  *) usage ;;
esac

file="src/$scene.rs"
[[ -f "$file" ]] || usage
if grep -qF "$to" "$file"; then
  sed -i.bak "s/$to/$from/" "$file"
else
  sed -i.bak "s/$from/$to/" "$file"
fi
rm -f "$file.bak"
grep -qF "$from" "$file" && grep -qF "$to" "$file" && { echo "touch.sh: $file has both values, cannot tell them apart" >&2; exit 1; }
echo "touch.sh: changed one colour in $file"