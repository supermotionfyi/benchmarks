#!/usr/bin/env bash
set -euo pipefail

video="${1:?usage: stills.sh <output.mp4> <outdir>}"
outdir="${2:?usage: stills.sh <output.mp4> <outdir>}"
mkdir -p "$outdir"

frames="$(ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=nb_read_frames -of csv=p=0 "$video")"
for k in 0 1 2 3 4 5 6 7 8 9; do
  frame=$(( (2 * k * (frames - 1) + 9) / 18 ))
  ffmpeg -v error -y -i "$video" -vf "select=eq(n\,$frame)" -vframes 1 "$outdir/frame-$(printf '%04d' "$frame").png"
done
echo "$frames frames; stills at k*(frames-1)/9 rounded, in $outdir"
