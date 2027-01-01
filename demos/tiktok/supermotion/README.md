# TikTok

A vertical voice clip with audio bars, captions and a goose. 1080x1920, 60 fps, 3070 frames. A Super Motion port of FFrames' [`tiktok`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/tiktok).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh tiktok
supermotion render nsh.tsx --composition tiktok -o tiktok.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** The glowing shapes have square corners where the original has ellipses. The bars are approximated from 64 logarithmic bands, not taken from the raw FFT. The original writes VP9 with transparency and Opus; we measured it with H.264 and AAC.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). [Results](../../README.md#all-22-demos).
