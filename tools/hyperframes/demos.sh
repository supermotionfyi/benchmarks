#!/usr/bin/env bash
# Usage: ./demos.sh setup | clean | <arm|svg-in-3d|neon-triangle> <default|tuned|tuned-any-encoder> <output.mp4>
#
# Renders a demo with HyperFrames from demos/<name>/hyperframes/index.html, which
# drives the shared three.js module in demos/<name>/three through the documented
# hf-seek adapter (render.js). The demo package with its own package.json and
# lockfile lives in demos/package-hyperframes; three.js is vendored from it into
# each project's assets/vendor, the shared modules from demos/<name>/three are
# copied to the project's three/ folder (sibling of assets/, as in the demo), and
# the flat demo assets from demos/<name>/assets are copied into assets/.
set -euo pipefail

script_dir="$(cd "$(dirname "$0")" && pwd)"
repo_root="$(cd "$script_dir/../.." && pwd)"
demos_root="$repo_root/demos"
package_dir="$demos_root/package-hyperframes"
all_demos="arm svg-in-3d neon-triangle"
usage="usage: demos.sh setup | clean | <arm|svg-in-3d|neon-triangle> <default|tuned|tuned-any-encoder> <output.mp4>"

ensure_package() {
  if [ ! -x "$package_dir/node_modules/.bin/hyperframes" ] || [ ! -d "$package_dir/node_modules/three" ]; then
    echo "demos/package-hyperframes is not installed; run tools/hyperframes/demos.sh setup first" >&2
    exit 1
  fi
}

vendor_three() {
  local project="$1"
  local three="$package_dir/node_modules/three"
  mkdir -p "$project/assets/vendor/addons"
  cp "$three/build/three.module.js" "$three/build/three.core.js" "$project/assets/vendor/"
  cp -R "$three/examples/jsm/." "$project/assets/vendor/addons/"
}

copy_shared() {
  local demo="$1"
  local project="$demos_root/$demo/hyperframes"
  rm -rf "$project/assets"
  mkdir -p "$project/assets"
  vendor_three "$project"
  rm -rf "$project/three"
  if [ -d "$demos_root/$demo/three" ]; then
    mkdir -p "$project/three"
    cp -R "$demos_root/$demo/three/." "$project/three/"
  else
    echo "$demo: demos/$demo/three is not there yet; render will fail until it is" >&2
  fi
  if [ -d "$demos_root/$demo/assets" ]; then
    find "$demos_root/$demo/assets" -maxdepth 1 -type f -exec cp {} "$project/assets/" \;
  else
    echo "$demo: demos/$demo/assets is not there yet; render will fail until it is" >&2
  fi
}

case "${1:-}" in
  setup)
    if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 22 || (major === 22 && minor >= 19) ? 0 : 1)'; then
      echo "HyperFrames 0.10.84 needs Node.js 22.19 or newer; found $(node --version)" >&2
      exit 1
    fi
    # The same system packages the headless shell needs as tools/hyperframes/setup.sh,
    # each checked on its own because ffmpeg may be present without them.
    if command -v dpkg-query >/dev/null; then
      missing=()
      for package in ffmpeg unzip ca-certificates fontconfig libnss3 libnspr4 libatk1.0-0t64 libatk-bridge2.0-0t64 \
        libcups2t64 libdrm2 libxkbcommon0 libatspi2.0-0t64 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 \
        libpango-1.0-0 libcairo2 libasound2t64; do
        dpkg-query -W -f='${Status}' "$package" 2>/dev/null | grep -q "install ok installed" || missing+=("$package")
      done
      if [ "${#missing[@]}" -gt 0 ]; then
        sudo apt-get update
        sudo apt-get install -y --no-install-recommends "${missing[@]}"
      fi
    fi
    npm ci --prefix "$package_dir" --no-audit --no-fund
    (cd "$package_dir" && node_modules/.bin/hyperframes browser ensure)
    for demo in $all_demos; do
      project="$demos_root/$demo/hyperframes"
      mkdir -p "$project"
      copy_shared "$demo"
    done
    echo "demos: hyperframes 0.10.84 and three 0.188.0 in demos/package-hyperframes; three vendored, shared modules and assets copied into demos/*/hyperframes/assets"
    exit 0
    ;;
  clean)
    cache_root="${HYPERFRAMES_CACHE_DIR:-$HOME/.cache/hyperframes}"
    history_root="${HYPERFRAMES_HISTORY_ROOT:-$cache_root/history}"
    for demo in $all_demos; do
      project="$demos_root/$demo/hyperframes"
      rm -rf "$project/out" "$project/renders" "$project/.hyperframes"
      if [ -d "$history_root" ]; then
        for project_file in "$history_root"/*/project.json; do
          [ -f "$project_file" ] || continue
          if grep -q -F "\"dir\":\"$project\"" "$project_file"; then
            rm -rf "$(dirname "$project_file")"
          fi
        done
      fi
    done
    rm -rf "$(node -p 'os.tmpdir()')/hyperframes-extract-cache-$(id -u)"
    exit 0
    ;;
esac

demo="${1:?$usage}"
track="${2:?$usage}"
output="${3:?$usage}"
case "$demo" in arm|svg-in-3d|neon-triangle) ;; *) echo "unknown demo '$demo'" >&2; exit 2 ;; esac
case "$track" in default|tuned|tuned-any-encoder) ;; *) echo "unknown track '$track'" >&2; exit 2 ;; esac
ensure_package
project="$demos_root/$demo/hyperframes"
if [ ! -d "$project/three" ] || [ ! -f "$project/assets/vendor/three.module.js" ]; then
  echo "demos/$demo/hyperframes/assets is not prepared; run demos.sh setup first" >&2
  exit 1
fi

mkdir -p "$(dirname "$output")"
output="$(cd "$(dirname "$output")" && pwd)/$(basename "$output")"

export HYPERFRAMES_NO_TELEMETRY=1
export HYPERFRAMES_NO_UPDATE_CHECK=1
hf="$package_dir/node_modules/.bin/hyperframes"

# Same speed settings and defaults as tools/hyperframes/render.sh; the sweep
# picks them for the tuned tracks.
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
    "$hf" render "$project" --crf 18 -o "$output"
    ;;
  tuned)
    "$hf" render "$project" --quality standard --crf 18 "${speed_flags[@]}" -o "$output"
    ;;
  tuned-any-encoder)
    "$hf" render "$project" --quality standard --crf 18 --gpu "${speed_flags[@]}" -o "$output"
    ;;
esac
