#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "usage: render.sh <title|cards|effects|footage|long> <default|tuned|tuned-any-encoder> <output.mp4>" >&2
  exit 2
}

[[ $# -eq 3 ]] || usage
scene=$1
track=$2
output=$3
case "$scene" in title|cards|effects|footage|long) ;; *) usage ;; esac
case "$track" in default|tuned|tuned-any-encoder) ;; *) usage ;; esac

mkdir -p "$(dirname "$output")"
case "$output" in
  /*) ;;
  *) output="$PWD/$output" ;;
esac

cd "$(dirname "$0")"
command -v cargo >/dev/null 2>&1 || source "${CARGO_HOME:-$HOME/.cargo}/env"

# fframes takes the first Vulkan device it is given, so a software driver must not be listed first.
if [[ -z "${VK_DRIVER_FILES:-}" ]]; then
  for icd in /usr/share/vulkan/icd.d/nvidia_icd.json /etc/vulkan/icd.d/nvidia_icd.json; do
    if [[ -f "$icd" ]]; then export VK_DRIVER_FILES="$icd"; break; fi
  done
fi

renderer_args=()
case "${FFRAMES_RENDERER:-gpu}" in
  gpu) ;;
  skia-cpu|cpu) renderer_args=(--renderer "$FFRAMES_RENDERER") ;;
  *) echo "render.sh: FFRAMES_RENDERER must be gpu, skia-cpu or cpu" >&2; exit 2 ;;
esac

now() { python3 -c 'import time; print(time.time())'; }

compile_start=$(now)
cargo build --release --locked --quiet
compile_end=$(now)
./target/release/fframes-bench --scene "$scene" --track "$track" --assets "$(cd ../../assets && pwd)" ${renderer_args[@]+"${renderer_args[@]}"} render -o "$output"
render_end=$(now)

python3 - "$compile_start" "$compile_end" "$render_end" <<'PY'
import sys
compile_start, compile_end, render_end = map(float, sys.argv[1:4])
compile = compile_end - compile_start
render = render_end - compile_end
print(f"fframes-bench: compile {compile:.2f} s, render {render:.2f} s, total {compile + render:.2f} s", file=sys.stderr)
print(f"harness-metric: compile_s={compile:.3f}")
print(f"harness-metric: render_s={render:.3f}")
PY