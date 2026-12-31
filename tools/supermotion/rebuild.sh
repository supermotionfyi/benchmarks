#!/bin/sh
# rebuild.sh [scene]: what Super Motion needs after one line of a scene changes.
#
# A scene is TSX and is not compiled into the binary. Every render first bundles the entry
# (TSX to QuickJS bytecode) and mounts it, and `supermotion compositions` does that and nothing
# else. So this script changes one line of the scene, times `compositions`, then one frame of a
# render, and puts the line back. (`render --timings` has a bundle_ms field, but in 0.2.3 it
# reads a few nanoseconds for these scenes, so the clock is used instead.)
#
#   SUPERMOTION_BIN  the supermotion binary (setup.sh builds bin/supermotion)
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
BIN=${SUPERMOTION_BIN:-$HERE/bin/supermotion}
scene=${1:-title}
file="$HERE/$scene.tsx"
[ -f "$file" ] || { printf 'usage: rebuild.sh [title|cards|effects|footage|long]\n' >&2; exit 2; }
[ -x "$BIN" ] || { printf 'rebuild.sh: no supermotion at %s; run setup.sh first\n' "$BIN" >&2; exit 1; }

cd "$HERE"
mkdir -p out
cp "$file" "out/rebuild-$scene.tsx"
trap 'cp "out/rebuild-$scene.tsx" "$file"; rm -f "out/rebuild-$scene.tsx"' EXIT
# One line: the composition's frame rate.
sed -i.bak 's/fps={30}/fps={31}/' "$file" && rm -f "$file.bak"
cmp -s "$file" "out/rebuild-$scene.tsx" && { printf 'rebuild.sh: no line to change in %s\n' "$file" >&2; exit 1; }

# Nanoseconds where date has them (Linux), whole seconds elsewhere.
now() {
    n=$(date +%s%N)
    case "$n" in
        '' | *[!0-9]*) date +%s ;;
        *) printf '%s' "$n" ;;
    esac
}
elapsed() {
    if [ "${#1}" -gt 10 ]; then
        printf '%d.%d' "$(( ($2 - $1) / 1000000000 ))" "$(( ($2 - $1) % 1000000000 / 100000000 ))"
    else
        printf '%d' "$(( $2 - $1 ))"
    fi
}

start=$(now)
"$BIN" compositions "$file" >/dev/null
end=$(now)
printf 'rebuild: %s bundled and mounted after a one-line change in %s s (supermotion compositions)\n' \
    "$scene" "$(elapsed "$start" "$end")"

start=$(now)
"$BIN" render "$file" --composition "$scene" --frames 0-0 -o "out/rebuild-$scene.mp4" --quiet
end=$(now)
printf 'rebuild: one frame rendered, bundled again, in %s s (supermotion render --frames 0-0)\n' \
    "$(elapsed "$start" "$end")"