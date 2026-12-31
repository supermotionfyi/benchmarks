#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 22 || (major === 22 && minor >= 19) ? 0 : 1)'; then
  echo "HyperFrames 0.10.84 needs Node.js 22.19 or newer; found $(node --version)" >&2
  exit 1
fi

# ffmpeg may be present without the browser's libraries, so each package is checked on its own.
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

npm ci --no-audit --no-fund
node_modules/.bin/hyperframes browser ensure

mkdir -p assets/fonts
cp ../../assets/fonts/Inter-Regular.ttf ../../assets/fonts/Inter-SemiBold.ttf ../../assets/fonts/Inter-Bold.ttf assets/fonts/
cp ../../assets/clip.mp4 ../../assets/captions.json ../../assets/tone.wav assets/
