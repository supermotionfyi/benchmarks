#!/usr/bin/env bash
# Usage: ./demos.sh <arm|svg-in-3d|neon-triangle> <default|tuned|tuned-any-encoder> <output.mp4>
#
# Renders a demo with Super Motion from demos/<name>/supermotion/nsh.tsx. The demo's
# assets in demos/<name>/assets are copied into demos/<name>/supermotion/assets on
# every run, because the bundler refuses files outside the project folder.
#
# default             the documented render command with only the benchmark's encoder
#                     set: H.264 by ffmpeg's libx264 at CRF 18, preset medium, yuv420p;
#                     no renderer, concurrency or segments flags.
# tuned               the same encoder settings, plus the speed switches below.
# tuned-any-encoder   like tuned, with --hardware auto (or SUPERMOTION_ANY_HARDWARE) and
#                     --preset ultrafast (or SUPERMOTION_ANY_PRESET).
#
#   SUPERMOTION_BIN           the supermotion binary (default: tools/supermotion/bin/supermotion)
#   SUPERMOTION_RENDERER      cpu, gpu or auto: the painter. Default: gpu when
#                             `supermotion doctor` reports the GPU check ok, else cpu.
#   SUPERMOTION_CONCURRENCY   painter threads, 1-256. Default: supermotion's own.
#   SUPERMOTION_SEGMENTS      off, auto or a number. Default: off.
#   SUPERMOTION_ANY_HARDWARE  tuned-any-encoder only: auto, software, nvenc, vaapi, qsv or amf.
#   SUPERMOTION_ANY_PRESET    tuned-any-encoder only: ultrafast to veryslow. Default: ultrafast.
#   SUPERMOTION_DEMO_FRAMES   optional frame range for short local checks, passed to --frames.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"

usage() {
  echo "usage: demos.sh <arm|svg-in-3d|neon-triangle> <default|tuned|tuned-any-encoder> <output.mp4>" >&2
  exit 2
}

[[ $# -eq 3 ]] || usage
demo="$1"
track="$2"
output="$3"
case "$demo" in arm|svg-in-3d|neon-triangle) ;; *) usage ;; esac
case "$track" in default|tuned|tuned-any-encoder) ;; *) usage ;; esac

bin="${SUPERMOTION_BIN:-$here/bin/supermotion}"
if [[ ! -x "$bin" ]]; then
  echo "demos.sh: no supermotion at $bin; run tools/supermotion/setup.sh first" >&2
  exit 1
fi

project="$root/demos/$demo/supermotion"
assets="$root/demos/$demo/assets"
if [[ ! -f "$project/nsh.tsx" ]]; then
  echo "demos.sh: demos/$demo/supermotion/nsh.tsx is missing" >&2
  exit 1
fi
if [[ ! -d "$assets" ]]; then
  echo "demos.sh: demos/$demo/assets is missing" >&2
  exit 1
fi

# The output path is relative to the caller's directory, not this script's folder.
case "$output" in
  /*) ;;
  *) output="$PWD/$output" ;;
esac
mkdir -p "$(dirname "$output")"

rm -rf "$project/assets"
mkdir -p "$project/assets"
cp -R "$assets/." "$project/assets/"

# ffmpeg 9.1 or newer is needed. tools/supermotion/setup.sh unpacks one into ./ffmpeg
# when the one on PATH is older; FFMPEG and FFPROBE name it to supermotion.
if [[ -x "$here/ffmpeg/bin/ffmpeg" ]]; then
  export FFMPEG="$here/ffmpeg/bin/ffmpeg"
  export FFPROBE="$here/ffmpeg/bin/ffprobe"
fi

# Software x264 at CRF 18, preset medium, yuv420p for default and tuned. Super
# Motion's own default preset is veryfast and --hardware auto takes a hardware
# encoder on Linux when there is one, so both are named.
args=(--codec h264 --crf 18 --preset "${DEMO_X264_PRESET:-medium}" --pixel-format yuv420p --encoder ffmpeg --hardware software)

case "$track" in
  default) ;;
  tuned) ;;
  tuned-any-encoder)
    any_hardware="${SUPERMOTION_ANY_HARDWARE:-auto}"
    any_preset="${SUPERMOTION_ANY_PRESET:-ultrafast}"
    args=(--codec h264 --crf 18 --preset "$any_preset" --pixel-format yuv420p --encoder ffmpeg --hardware "$any_hardware")
    ;;
esac

if [[ "$track" != default ]]; then
  renderer="${SUPERMOTION_RENDERER:-}"
  if [[ -z "$renderer" ]]; then
    renderer=cpu
    doctor_json="$("$bin" doctor --json 2>/dev/null || true)"
    if [[ "$doctor_json" == *'"name":"gpu","status":"ok"'* ]]; then
      renderer=gpu
    fi
  fi
  args+=(--renderer "$renderer")
  if [[ -n "${SUPERMOTION_CONCURRENCY:-}" ]]; then
    args+=(--concurrency "$SUPERMOTION_CONCURRENCY")
  fi
  segments="${SUPERMOTION_SEGMENTS:-off}"
  if [[ "$segments" != off ]]; then
    args+=(--segments "$segments")
  fi
fi

if [[ -n "${SUPERMOTION_DEMO_FRAMES:-}" ]]; then
  args+=(--frames "$SUPERMOTION_DEMO_FRAMES")
fi

now() { python3 -c 'import time; print(time.time())'; }

# The render runs from the demo project folder, so the cache and local assets are
# resolved there. Its wall time, start-up and bundling included, is the harness metric.
start=$(now)
(cd "$project" && "$bin" render nsh.tsx --composition "$demo" -o "$output" "${args[@]}")
end=$(now)

python3 - "$start" "$end" <<'PY'
import sys
start, end = map(float, sys.argv[1:3])
print(f"harness-metric: render_s={end - start:.3f}")
PY
