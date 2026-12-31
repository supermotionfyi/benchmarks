#!/bin/sh
# clean.sh removes what Super Motion keeps between renders that was made from a scene or its
# assets, before every measured run:
#   .supermotion/cache in this folder, or $SUPERMOTION_CACHE: downloaded media, the segments of
#     `render --cache` and saved bakes (`supermotion cache clear`);
#   out/, the stills and trial renders of this folder.
# What stays: the GPU shader cache in the user's cache folder (compiled code), the toolchain,
# the source and build output, the binary, ffmpeg and the copied assets.
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
BIN=${SUPERMOTION_BIN:-$HERE/bin/supermotion}

if [ -x "$BIN" ]; then
    (cd "$HERE" && "$BIN" cache clear)
else
    rm -rf "$HERE/.supermotion/cache"
fi
if [ -n "${SUPERMOTION_CACHE:-}" ]; then
    rm -rf "$SUPERMOTION_CACHE/media" "$SUPERMOTION_CACHE/segments" "$SUPERMOTION_CACHE/bakes"
fi
rm -rf "$HERE/out"