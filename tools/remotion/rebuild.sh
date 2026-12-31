#!/usr/bin/env bash
# Rebuild after a one-line change to a scene.
#
# Remotion has no compile step: every render bundles src/ into a temporary
# directory first, and that bundling is part of the wall time measured for
# render.sh. Nothing else is rebuilt. So that the cost of a change can be timed
# on its own, this runs the documented bundler with the bundle cache in the
# state a previous render left it (warm unless clean.sh ran) and prints the time.
set -euo pipefail
cd "$(dirname "$0")"
now() { python3 -c 'import time; print(int(time.time() * 1000))'; }
start=$(now)
npx remotion bundle src/index.ts --out-dir=build >/dev/null
end=$(now)
echo "Bundled src/ into build/ in $((end - start)) ms"