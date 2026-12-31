#!/usr/bin/env bash
# Clears what Remotion keeps between runs. Installed packages (node_modules),
# the downloaded browser (node_modules/.remotion) and the copied assets
# (public/, src/captions.json) stay.
set -euo pipefail
cd "$(dirname "$0")"

# Webpack bundler cache (--bundle-cache, on by default).
rm -rf node_modules/.cache

# Output of `npx remotion bundle` (rebuild.sh) and the default render location.
rm -rf build out

# Temporary bundles, frame directories and browser profiles that only a
# crashed render leaves behind; a finished render removes them itself.
tmp="${TMPDIR:-/tmp}"
rm -rf "$tmp"/remotion-webpack-bundle-* \
       "$tmp"/react-motion-render-* \
       "$tmp"/remotion-v*-assets* \
       "$tmp"/puppeteer_dev_chrome_profile-* 2>/dev/null || true

echo "Cleared bundle cache, build/, out/ and leftover temporary files."