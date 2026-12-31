#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
command -v cargo >/dev/null 2>&1 || source "${CARGO_HOME:-$HOME/.cargo}/env"

now() { python3 -c 'import time; print(time.time())'; }
timed_build() {
  local start end
  start=$(now)
  cargo build --release --locked --quiet
  end=$(now)
  python3 -c "print('fframes-bench: $1 took', round($end - $start, 2), 's')" >&2
}

[[ -x target/release/fframes-bench ]] || { echo "rebuild: run setup.sh first" >&2; exit 1; }
./touch.sh title
timed_build "rebuild after a one-line scene change"
./touch.sh title
timed_build "rebuild after changing it back"
grep -qF 'fill="#38BDF8"' src/title.rs