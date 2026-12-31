#!/usr/bin/env bash
# Prepares this folder on Ubuntu 24.04 (no Docker), from nothing:
#  1. Node.js 18 or later (apt, if it is missing or older)
#  2. shared libraries Chrome Headless Shell needs, each one checked on its own (apt)
#  3. the pinned npm packages (package-lock.json)
#  4. a copy of the repository assets in public/ and the captions in src/
#  5. the pinned browser that Remotion downloads into node_modules/.remotion, and
#     the GPU check that picks the GL backend for the tuned renders
set -euo pipefail
cd "$(dirname "$0")"

SUDO=""
if [[ $EUID -ne 0 ]]; then
  SUDO="sudo"
fi

node_ok() {
  command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 &&
    node -e 'process.exit(process.versions.node.split(".")[0] >= 18 ? 0 : 1)'
}

# 1. Node.js 18 or later. Ubuntu 24.04's own packages provide it.
if ! node_ok; then
  if [[ "$(uname -s)" == Linux ]] && command -v apt-get >/dev/null 2>&1; then
    $SUDO apt-get update -y
    $SUDO apt-get install -y nodejs npm
  fi
  if ! node_ok; then
    echo "Node.js 18 or later with npm is required; Ubuntu's nodejs and npm packages did not provide it." >&2
    exit 1
  fi
fi

# 2. Linux dependencies, from https://www.remotion.dev/docs/miscellaneous/linux-dependencies
#    plus libegl1, which Chrome loads at runtime for --gl=angle-egl (the GPU path
#    render.sh takes on a machine with an NVIDIA GPU). Every package is checked
#    on its own and only the missing ones are installed; nothing is inferred
#    from another package being present.
if [[ "$(uname -s)" == Linux ]]; then
  # Ubuntu 24.04 renamed these packages; asking for the old names runs apt every time.
  alsa=libasound2 atk=libatk1.0-0 cups=libcups2 bridge=libatk-bridge2.0-0
  if [[ -r /etc/os-release ]] && . /etc/os-release && [[ "${VERSION_ID:-0}" > 24 ]]; then
    alsa=libasound2t64 atk=libatk1.0-0t64 cups=libcups2t64 bridge=libatk-bridge2.0-0t64
  fi
  missing=()
  for pkg in libnss3 libdbus-1-3 "$atk" "$alsa" libxrandr2 libxkbcommon-dev \
      libxfixes3 libxcomposite1 libxdamage1 libgbm-dev "$cups" libcairo2 libpango-1.0-0 \
      "$bridge" libegl1; do
    if ! dpkg-query -W -f='${Status}' "$pkg" 2>/dev/null | grep -q "install ok installed"; then
      missing+=("$pkg")
    fi
  done
  if (( ${#missing[@]} )); then
    echo "Installing: ${missing[*]}"
    $SUDO apt-get update -y
    $SUDO apt-get install -y "${missing[@]}"
  else
    echo "Chrome Headless Shell libraries are installed."
  fi
fi

# 3. Packages, exact versions from the lockfile.
npm ci --no-audit --no-fund

# 4. Assets. staticFile() serves public/, so the fonts, clip and tone go there;
#    the captions are imported at bundle time.
mkdir -p public
cp -R ../../assets/. public/
cp ../../assets/captions.json src/captions.json

# 5. Browser: Remotion's pinned Chrome Headless Shell, downloaded into
#    node_modules/.remotion (https://www.remotion.dev/docs/miscellaneous/chrome-headless-shell),
#    then the GPU check that decides the GL backend of the tuned tracks.
npx remotion browser ensure
./gpu-check.sh

du -sh node_modules node_modules/.remotion public 2>/dev/null || true
echo "Setup complete. Render with ./render.sh <scene> <default|tuned|tuned-any-encoder> <output.mp4>"