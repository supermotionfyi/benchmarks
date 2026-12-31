#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 22 || (major === 22 && minor >= 19) ? 0 : 1)'; then
  echo "HyperFrames 0.10.84 needs Node.js 22.19 or newer; found $(node --version)" >&2
  exit 1
fi

if ! command -v ffmpeg >/dev/null || ! command -v ffprobe >/dev/null || ! command -v unzip >/dev/null; then
  sudo apt-get update
  sudo apt-get install -y --no-install-recommends ffmpeg unzip ca-certificates fontconfig \
    libgbm1 libnss3 libatk-bridge2.0-0 libdrm2 libxcomposite1 libxdamage1 libxrandr2 \
    libcups2 libasound2t64 libpangocairo-1.0-0 libxshmfence1 libgtk-3-0
fi

npm ci --no-audit --no-fund
node_modules/.bin/hyperframes browser ensure

mkdir -p assets/fonts
cp ../../assets/fonts/Inter-Regular.ttf ../../assets/fonts/Inter-SemiBold.ttf ../../assets/fonts/Inter-Bold.ttf assets/fonts/
cp ../../assets/clip.mp4 ../../assets/captions.json ../../assets/tone.wav assets/
