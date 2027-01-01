#!/bin/sh
set -eu
SUPERMOTION="${SUPERMOTION:-supermotion}"
cd "$(dirname "$0")"
still() { "$SUPERMOTION" still nsh.tsx --composition "$1" -o "$2"; }
still social-preview ../../social-preview.png
for theme in light dark; do
  still "banner-$theme" "../banner-$theme.webp"
  still "banner-$theme-phone" "../banner-$theme-phone.webp"
  rm -rf "out/$theme"
  "$SUPERMOTION" frames nsh.tsx --composition "banner-$theme" -o "out/$theme"
  python3 - "out/$theme" "../banner-$theme-motion.webp" <<'PY'
import sys
from pathlib import Path
from PIL import Image

frames = [Image.open(path).convert("RGB").resize((1280, 432), Image.LANCZOS) for path in sorted(Path(sys.argv[1]).glob("*.png"))]
frames[0].save(sys.argv[2], save_all=True, append_images=frames[1:], duration=40, loop=0, quality=50, method=4, minimize_size=True)
PY
done
