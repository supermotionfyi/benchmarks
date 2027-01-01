# Captions

<picture><source media="(prefers-reduced-motion: reduce)" srcset="../../images/captions.webp"><img src="../../images/captions-motion.webp" alt="one sentence shown in four caption styles" width="100%"></picture>

One transcript shown in four caption styles. 1920x1080, 30 fps, 240 frames. A Super Motion port of FFrames' [`captions`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/captions).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh captions
supermotion render nsh.tsx --composition captions -o captions.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** We compared the source code and found no difference.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES).
