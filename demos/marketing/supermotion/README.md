# Marketing

An FFrames announcement with audio bars, captions and a code window. 1920x1080, 60 fps, 1310 frames. A Super Motion port of FFrames' [`marketing`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/marketing).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh marketing
supermotion render nsh.tsx --composition marketing -o marketing.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** The audio spectra are computed beforehand and read from `assets/spectra.json`; FFrames computes them during the render. The original encodes HEVC; we measured it with x264.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). [Results](../../README.md#all-22-demos).
