#!/bin/sh
# render.sh <scene> <default|tuned|tuned-any-encoder> <output.mp4>
#
#   default             the render command of the supermotion guide (`supermotion skill`, "The
#                       Loop", step 7), with the output the benchmark requires set on it: H.264
#                       by ffmpeg's libx264 at CRF 18, preset medium, yuv420p.
#   tuned               the same encoder settings, with the speed switches below. Every one of
#                       them can be set from the environment, for the sweep that picks them.
#   tuned-any-encoder   like tuned, with `--hardware auto`, so ffmpeg takes the machine's
#                       hardware H.264 encoder when it has one, at the fastest preset.
#
#   SUPERMOTION_BIN           the supermotion binary (setup.sh builds bin/supermotion)
#   SUPERMOTION_RENDERER      cpu, gpu or auto: the painter. Default: gpu when `supermotion
#                            doctor` finds a GPU, else cpu.
#   SUPERMOTION_CONCURRENCY   painter threads, 1-256. Default: supermotion's own, which is 3/4
#                            of the cores for software video and up to 4 on the GPU.
#   SUPERMOTION_SEGMENTS      off, auto or a number: ffmpeg processes encoding at once, each
#                            with the same settings, joined by a stream copy. Default: off.
#   SUPERMOTION_ANY_HARDWARE  tuned-any-encoder only: auto, software, nvenc, vaapi, qsv or amf.
#   SUPERMOTION_ANY_PRESET    tuned-any-encoder only: ultrafast to veryslow. Default: ultrafast.
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
BIN=${SUPERMOTION_BIN:-$HERE/bin/supermotion}

usage() {
    printf 'usage: render.sh <title|cards|effects|footage|long> <default|tuned|tuned-any-encoder> <output.mp4>\n' >&2
    exit 2
}

[ "$#" -eq 3 ] || usage
scene=$1
track=$2
out=$3
[ -f "$HERE/$scene.tsx" ] || usage
[ -x "$BIN" ] || { printf 'render.sh: no supermotion at %s; run setup.sh first\n' "$BIN" >&2; exit 1; }

# A relative output path is kept as given, relative to the caller's folder.
case "$out" in
    /*) ;;
    *) out=$PWD/$out ;;
esac
mkdir -p "$(dirname "$out")"

# ffmpeg 9.1 or newer is needed. setup.sh unpacks one into ./ffmpeg when the one on PATH is
# older; the FFMPEG and FFPROBE variables name it to supermotion.
if [ -x "$HERE/ffmpeg/bin/ffmpeg" ]; then
    FFMPEG=$HERE/ffmpeg/bin/ffmpeg
    FFPROBE=$HERE/ffmpeg/bin/ffprobe
    export FFMPEG FFPROBE
fi

# Software x264 at CRF 18, preset medium, yuv420p: the benchmark's encoder for both tracks.
# supermotion's own default preset is veryfast and `--hardware auto` takes a hardware encoder
# on Linux when there is one, so both are named here.
ENCODER="--codec h264 --crf 18 --preset medium --pixel-format yuv420p --encoder ffmpeg --hardware software"

case "$track" in
    default) ARGS="$ENCODER" ;;
    tuned) ARGS="$ENCODER" ;;
    tuned-any-encoder)
        ANY_HARDWARE=${SUPERMOTION_ANY_HARDWARE:-auto}
        ANY_PRESET=${SUPERMOTION_ANY_PRESET:-ultrafast}
        ARGS="--codec h264 --crf 18 --preset $ANY_PRESET --pixel-format yuv420p --encoder ffmpeg --hardware $ANY_HARDWARE"
        ;;
    *) usage ;;
esac

if [ "$track" != default ]; then
    RENDERER=${SUPERMOTION_RENDERER:-}
    if [ -z "$RENDERER" ]; then
        RENDERER=cpu
        if "$BIN" doctor --json 2>/dev/null | grep -q '"name":"gpu","status":"ok"'; then
            RENDERER=gpu
        fi
    fi
    ARGS="$ARGS --renderer $RENDERER"
    if [ -n "${SUPERMOTION_CONCURRENCY:-}" ]; then
        ARGS="$ARGS --concurrency $SUPERMOTION_CONCURRENCY"
    fi
    SEGMENTS=${SUPERMOTION_SEGMENTS:-off}
    if [ "$SEGMENTS" != off ]; then
        ARGS="$ARGS --segments $SEGMENTS"
    fi
fi

# The scenes import copies of the repository's assets from this folder (setup.sh puts them
# here; the bundler refuses a file outside it).
if [ ! -f "$HERE/assets/captions.json" ]; then
    mkdir -p "$HERE/assets"
    cp "$HERE/../../assets/clip.mp4" "$HERE/../../assets/tone.wav" "$HERE/../../assets/captions.json" "$HERE/assets/"
fi

# The cache and any relative asset live in this folder, so render from here.
cd "$HERE"
exec "$BIN" render "$HERE/$scene.tsx" --composition "$scene" -o "$out" $ARGS