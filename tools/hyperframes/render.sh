#!/usr/bin/env bash
set -euo pipefail

usage="usage: render.sh <title|cards|effects|footage|long> <default|tuned|tuned-any-encoder> <output.mp4>"
scene="${1:?usage: $usage}"
track="${2:?usage: $usage}"
output="${3:?usage: $usage}"
case "$scene" in title|cards|effects|footage|long) ;; *) echo "unknown scene '$scene'" >&2; exit 2 ;; esac
case "$track" in default|tuned|tuned-any-encoder) ;; *) echo "unknown track '$track'" >&2; exit 2 ;; esac

mkdir -p "$(dirname "$output")"
output="$(cd "$(dirname "$output")" && pwd)/$(basename "$output")"

cd "$(dirname "$0")"
if [ ! -f assets/clip.mp4 ] || [ ! -d node_modules/hyperframes ]; then
  echo "assets or node_modules are missing; run setup.sh first" >&2
  exit 1
fi
export HYPERFRAMES_NO_TELEMETRY=1
export HYPERFRAMES_NO_UPDATE_CHECK=1

workers="${HYPERFRAMES_WORKERS:-4}"
browser_gpu="${HYPERFRAMES_BROWSER_GPU:-auto}"
fast_capture="${HYPERFRAMES_FAST_CAPTURE:-default}"

speed_flags=(--workers "$workers")
case "$browser_gpu" in
  auto) ;;
  on) speed_flags+=(--browser-gpu) ;;
  off) speed_flags+=(--no-browser-gpu) ;;
  *) echo "HYPERFRAMES_BROWSER_GPU must be auto, on or off" >&2; exit 2 ;;
esac
case "$fast_capture" in
  default) ;;
  on) speed_flags+=(--experimental-fast-capture) ;;
  off) speed_flags+=(--experimental-fast-capture=false) ;;
  *) echo "HYPERFRAMES_FAST_CAPTURE must be default, on or off" >&2; exit 2 ;;
esac

case "$track" in
  default)
    node_modules/.bin/hyperframes render -c "compositions/$scene.html" --crf 18 -o "$output"
    ;;
  tuned)
    node_modules/.bin/hyperframes render -c "compositions/$scene.html" --quality standard --crf 18 "${speed_flags[@]}" -o "$output"
    ;;
  tuned-any-encoder)
    node_modules/.bin/hyperframes render -c "compositions/$scene.html" --quality standard --crf 18 --gpu "${speed_flags[@]}" -o "$output"
    ;;
esac
