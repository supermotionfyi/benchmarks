#!/usr/bin/env bash
# Usage: ./render.sh <scene> <default|tuned|tuned-any-encoder> <output.mp4>
#
# default             the documented render command with only the codec and the
#                     output path set (the size is fixed in src/Root.tsx)
# tuned               the documented speed settings; NOTES.md lists the page
#                     each comes from. Encoder settings stay at CRF 18 and x264
#                     preset medium.
# tuned-any-encoder   tuned, but with the hardware encoder when the machine has
#                     one, or with the x264 preset REMOTION_ANY_ENCODER names.
#
# Speed settings of the tuned tracks, each overridable for the sweep
# (sweep.json lists the values to try):
#   REMOTION_CONCURRENCY=<n|n%>   browser tabs. Default 100%, all CPU threads.
#   REMOTION_GL=<backend>         e.g. angle-egl (default on Linux with an
#                                 NVIDIA GPU), null (software).
#   REMOTION_CHROME_MODE=<mode>   headless-shell (default) or chrome-for-testing.
#   REMOTION_BUNDLER=<name>       rspack (default) or webpack.
#   REMOTION_SHARED_MEMORY_CAPTURE=<0|1>  0 takes regular JPEG screenshots.
#   REMOTION_JPEG_QUALITY=<0-100> only used when screenshots are taken.
#   REMOTION_ANY_ENCODER=<preset> tuned-any-encoder only: an x264 preset such as
#                                 ultrafast instead of the hardware encoder.
set -euo pipefail
cd "$(dirname "$0")"

usage() {
  echo "Usage: $0 <title|cards|effects|footage|long> <default|tuned|tuned-any-encoder> <output.mp4>" >&2
  exit 2
}

scene="${1:-}"
track="${2:-}"
out="${3:-}"
case "$scene" in title|cards|effects|footage|long) ;; *) usage ;; esac
case "$track" in default|tuned|tuned-any-encoder) ;; *) usage ;; esac
[[ -n "$out" ]] || usage

# The output path is relative to the caller's directory, not this folder.
if [[ "$out" != /* ]]; then
  out="$PWD/$out"
fi
mkdir -p "$(dirname "$out")"

# OpenGL backend (https://www.remotion.dev/docs/gl-options, /docs/gpu): the GPU
# composites and rasterises CSS filters, shadows, gradients and transforms, which
# headless Chrome leaves in software by default; angle-egl is the documented
# choice for a Linux machine with an NVIDIA GPU. gpu-check.sh (run by setup.sh,
# repeated here if its answer is missing) asks `npx remotion gpu` whether
# angle-egl really reaches the GPU (/docs/cli/gpu) and keeps the answer in
# node_modules/.remotion, which survives clean.sh.
gl="${REMOTION_GL:-}"
gpu_check=node_modules/.remotion/gl-backend
if [[ -z "$gl" && "$track" != default ]]; then
  if [[ ! -s "$gpu_check" ]]; then
    ./gpu-check.sh >&2
  fi
  gl=$(cat "$gpu_check")
fi
gl_flags=()
[[ "$gl" != null ]] && gl_flags=(--gl="$gl")

# Browser (https://www.remotion.dev/docs/miscellaneous/chrome-headless-shell).
chrome_flags=()
if [[ -n "${REMOTION_CHROME_MODE:-}" ]]; then
  chrome_flags=(--chrome-mode="$REMOTION_CHROME_MODE")
fi

# Tabs (https://www.remotion.dev/docs/terminology/concurrency, /docs/config:
# the tip there is to use every CPU thread; Remotion's own default is half of
# them, capped at 8). The sweep decides the value per scene.
concurrency="${REMOTION_CONCURRENCY:-100%}"

# Bundler (https://www.remotion.dev/docs/cli/render: --rspack).
bundler_flags=(--rspack)
if [[ "${REMOTION_BUNDLER:-rspack}" == webpack ]]; then
  bundler_flags=()
fi

# Frames (https://www.remotion.dev/docs/shared-memory-capture): bitmaps shared
# with FFmpeg by default, or regular JPEG screenshots. Screenshots are full
# range, and FFmpeg then writes yuvj420p unless a colour space is set, so the
# screenshot paths take --color-space=bt709 (https://www.remotion.dev/docs/quality)
# to keep a yuv420p file.
frame_flags=()
if [[ "${REMOTION_SHARED_MEMORY_CAPTURE:-1}" == 0 || "${REMOTION_CHROME_MODE:-}" == chrome-for-testing ]]; then
  frame_flags=(--color-space=bt709)
fi
if [[ "${REMOTION_SHARED_MEMORY_CAPTURE:-1}" == 0 ]]; then
  frame_flags+=(--disable-shared-memory-capture)
fi
if [[ -n "${REMOTION_JPEG_QUALITY:-}" ]]; then
  frame_flags+=(--jpeg-quality="$REMOTION_JPEG_QUALITY")
fi

# Encoder for the any-encoder track
# (https://www.remotion.dev/docs/hardware-acceleration): NVENC on Linux with an
# NVIDIA GPU, VideoToolbox on macOS, otherwise software x264 at 8 Mbit/s; or
# the given x264 preset.
encoder_flags=(--hardware-acceleration=if-possible --video-bitrate=8M)
if [[ -n "${REMOTION_ANY_ENCODER:-}" ]]; then
  encoder_flags=(--x264-preset="$REMOTION_ANY_ENCODER")
fi

echo "remotion $track: concurrency=$concurrency gl=$gl chrome=${REMOTION_CHROME_MODE:-headless-shell} bundler=${REMOTION_BUNDLER:-rspack} shared_memory=${REMOTION_SHARED_MEMORY_CAPTURE:-1} extra=${frame_flags[*]:-none}" >&2

case "$track" in
  default)
    exec npx remotion render src/index.ts "$scene" "$out" --codec=h264
    ;;
  tuned)
    exec npx remotion render src/index.ts "$scene" "$out" --codec=h264 \
      --concurrency="$concurrency" ${gl_flags[@]+"${gl_flags[@]}"} ${chrome_flags[@]+"${chrome_flags[@]}"} \
      ${bundler_flags[@]+"${bundler_flags[@]}"} ${frame_flags[@]+"${frame_flags[@]}"}
    ;;
  tuned-any-encoder)
    exec npx remotion render src/index.ts "$scene" "$out" --codec=h264 \
      --concurrency="$concurrency" ${gl_flags[@]+"${gl_flags[@]}"} ${chrome_flags[@]+"${chrome_flags[@]}"} \
      ${bundler_flags[@]+"${bundler_flags[@]}"} ${frame_flags[@]+"${frame_flags[@]}"} "${encoder_flags[@]}"
    ;;
esac