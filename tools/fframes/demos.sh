#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "usage: demos.sh <arm|svg-in-3d|neon-triangle> <default|tuned> <output.mp4>" >&2
  exit 2
}

[[ $# -eq 3 ]] || usage
demo=$1
track=$2
output=$3
case "$demo" in arm|svg-in-3d|neon-triangle) ;; *) usage ;; esac
case "$track" in default|tuned) ;; *) usage ;; esac

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
demo_dir="$root/demos/$demo/fframes"
build_dir="$demo_dir/build"

case "$output" in
  /*) ;;
  *) output="$PWD/$output" ;;
esac
mkdir -p "$(dirname "$output")"

command -v cargo >/dev/null 2>&1 || source "${CARGO_HOME:-$HOME/.cargo}/env"

# why: fframes takes the first Vulkan device, so a software driver must not come before the NVIDIA GPU.
if [[ -z "${VK_DRIVER_FILES:-}" ]]; then
  for icd in /usr/share/vulkan/icd.d/nvidia_icd.json /etc/vulkan/icd.d/nvidia_icd.json; do
    if [[ -f "$icd" ]]; then export VK_DRIVER_FILES="$icd"; break; fi
  done
fi

if [[ ! -f "$build_dir/Cargo.toml" ]]; then
  echo "demos.sh: demos/$demo/fframes/build is missing; run demos/$demo/fframes/setup.sh first" >&2
  exit 1
fi

case "$demo" in
  arm)
    binary=arm
    if [[ ! -d "$build_dir/examples/arm/dynamic_media" ]]; then
      echo "demos.sh: arm soundtrack is missing; run demos/arm/fframes/setup.sh first" >&2
      exit 1
    fi
    ;;
  svg-in-3d) binary=svg-in-3d ;;
  neon-triangle) binary=neon_triangle_example_bin ;;
esac

now() { python3 -c 'import time; print(time.time())'; }

# The preset is compiled into the demo, so a new one rebuilds it, in the cold run of the harness.
main_rs="$build_dir/examples/$demo/src/main.rs"
preset="${DEMO_X264_PRESET:-medium}"
grep -q '("preset", "[a-z]*")' "$main_rs" || { echo "demos.sh: no x264 preset in $main_rs" >&2; exit 1; }
if ! grep -q "(\"preset\", \"$preset\")" "$main_rs"; then
  sed -i.bak -E "s/\(\"preset\", \"[a-z]+\"\)/(\"preset\", \"$preset\")/" "$main_rs"
  rm -f "$main_rs.bak"
fi

compile_start=$(now)
(cd "$build_dir" && cargo build --release --locked --quiet)
compile_end=$(now)

range_args=()
if [[ -n "${FFRAMES_DEMO_RANGE:-}" ]]; then
  range_args=("${FFRAMES_DEMO_RANGE}")
fi
(cd "$build_dir" && "./target/release/$binary" render ${range_args[@]+"${range_args[@]}"} -o "$output")
render_end=$(now)

python3 - "$compile_start" "$compile_end" "$render_end" <<'PY'
import sys
compile_start, compile_end, render_end = map(float, sys.argv[1:4])
compile_s = compile_end - compile_start
render_s = render_end - compile_end
print(f"fframes demo: compile {compile_s:.2f} s, render {render_s:.2f} s, total {compile_s + render_s:.2f} s", file=sys.stderr)
print(f"harness-metric: compile_s={compile_s:.3f}")
print(f"harness-metric: render_s={render_s:.3f}")
PY
