#!/usr/bin/env bash
# Usage: ./demos.sh setup | clean
#        ./demos.sh <arm|svg-in-3d|neon-triangle> <default|tuned|tuned-any-encoder> <output.mp4>
#
# setup               installs demos/package-remotion from its lockfile (npm ci), the
#                     Chromium Headless Shell it renders with, and the Ubuntu libraries
#                     when needed. Nothing is installed globally.
# clean               clears caches made from the scenes and the copied assets.
#
# Renders a demo with Remotion from demos/<name>/remotion/index.tsx, which drives
# the shared three.js module in demos/<name>/three. The demo package with its own
# package.json and lockfile lives in demos/package-remotion; the demo's assets in
# demos/<name>/assets are copied to its public/demos/<name> for staticFile().
#
# default             the documented render command with only the codec and output
#                     path set. The GL backend comes from demos.config.ts: three.js
#                     needs WebGL (/docs/three), angle-egl on Linux.
# tuned               the same speed settings as render.sh: all CPU threads as tabs
#                     and Rspack (REMOTION_CONCURRENCY, REMOTION_BUNDLER override).
# tuned-any-encoder   tuned plus the hardware encoder, or REMOTION_ANY_ENCODER.
#
# REMOTION_GL overrides the GL backend chosen by demos.config.ts.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"

usage() {
  echo "Usage: $0 <arm|svg-in-3d|neon-triangle> <default|tuned|tuned-any-encoder> <output.mp4>" >&2
  exit 2
}

case "${1:-}" in
  setup)
    pkg="$root/demos/package-remotion"
    if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
      echo "Node.js 18 or newer with npm is required" >&2
      exit 1
    fi
    if ! node -e 'process.exit(process.versions.node.split(".")[0] >= 18 ? 0 : 1)'; then
      echo "Node.js 18 or newer is required; found $(node --version)" >&2
      exit 1
    fi
    if [[ "$(uname -s)" == Linux ]] && command -v apt-get >/dev/null 2>&1; then
      SUDO=""
      [[ $EUID -ne 0 ]] && SUDO="sudo"
      missing=()
      for pkgname in libnss3 libdbus-1-3 libatk1.0-0t64 libatk-bridge2.0-0t64 libasound2t64 \
          libcups2t64 libxrandr2 libxkbcommon-dev libxfixes3 libxcomposite1 libxdamage1 \
          libgbm-dev libcairo2 libpango-1.0-0 libegl1; do
        dpkg-query -W -f='${Status}' "$pkgname" 2>/dev/null | grep -q "install ok installed" || missing+=("$pkgname")
      done
      if (( ${#missing[@]} )); then
        $SUDO apt-get update -y
        $SUDO apt-get install -y --no-install-recommends "${missing[@]}"
      fi
    fi
    cd "$pkg"
    npm ci --no-audit --no-fund
    ./node_modules/.bin/remotion browser ensure
    "$here/gpu-check.sh" "$pkg"
    echo "demos: Remotion $pkg ready"
    exit 0
    ;;
  clean)
    pkg="$root/demos/package-remotion"
    rm -rf "$pkg/node_modules/.cache" "$pkg/public/demos" "$pkg/out" "$pkg/build"
    exit 0
    ;;
esac

demo="${1:-}"
track="${2:-}"
out="${3:-}"
case "$demo" in arm|svg-in-3d|neon-triangle) ;; *) usage ;; esac
case "$track" in default|tuned|tuned-any-encoder) ;; *) usage ;; esac
[[ -n "$out" ]] || usage

pkg="$root/demos/package-remotion"
assets="$root/demos/$demo/assets"
if [[ ! -d "$assets" ]]; then
  echo "demos/$demo/assets is missing; it holds the fonts, textures and sounds of the demo." >&2
  exit 1
fi
if [[ ! -x "$pkg/node_modules/.bin/remotion" ]]; then
  echo "demos/package-remotion is not installed; run tools/remotion/demos.sh setup first" >&2
  exit 1
fi
mkdir -p "$pkg/public/demos/$demo"
cp -R "$assets/." "$pkg/public/demos/$demo/"

# The output path is relative to the caller's directory, not this folder.
if [[ "$out" != /* ]]; then
  out="$PWD/$out"
fi
mkdir -p "$(dirname "$out")"

entry="../$demo/remotion/index.tsx"

# Tabs and bundler as in render.sh.
concurrency="${REMOTION_CONCURRENCY:-100%}"
bundler_flags=(--rspack)
if [[ "${REMOTION_BUNDLER:-rspack}" == webpack ]]; then
  bundler_flags=()
fi
encoder_flags=(--hardware-acceleration=if-possible --video-bitrate=8M)
if [[ -n "${REMOTION_ANY_ENCODER:-}" ]]; then
  encoder_flags=(--x264-preset="$REMOTION_ANY_ENCODER")
fi
if [[ -z "${REMOTION_GL:-}" && ! -s "$pkg/node_modules/.remotion/gl-backend" ]]; then
  "$here/gpu-check.sh" "$pkg" >&2
fi

preset_flags=()
if [[ -n "${DEMO_X264_PRESET:-}" ]]; then
  preset_flags=(--x264-preset="$DEMO_X264_PRESET")
fi

cd "$pkg"
echo "remotion demo $demo $track: package=$pkg concurrency=$concurrency bundler=${REMOTION_BUNDLER:-rspack} gl=${REMOTION_GL:-from demos.config.ts}" >&2

case "$track" in
  default)
    exec ./node_modules/.bin/remotion render --config="$here/demos.config.ts" "$entry" "$demo" "$out" --codec=h264 \
      ${preset_flags[@]+"${preset_flags[@]}"}
    ;;
  tuned)
    exec ./node_modules/.bin/remotion render --config="$here/demos.config.ts" "$entry" "$demo" "$out" --codec=h264 \
      --concurrency="$concurrency" ${bundler_flags[@]+"${bundler_flags[@]}"} ${preset_flags[@]+"${preset_flags[@]}"}
    ;;
  tuned-any-encoder)
    exec ./node_modules/.bin/remotion render --config="$here/demos.config.ts" "$entry" "$demo" "$out" --codec=h264 \
      --concurrency="$concurrency" ${bundler_flags[@]+"${bundler_flags[@]}"} "${encoder_flags[@]}"
    ;;
esac
