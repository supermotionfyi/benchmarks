# Low poly art

![an eagle owl drawn from flat triangles](../../images/low-poly-art-motion.webp)

An owl built from 2394 polygons, with a noisy title and audio bars. 1920x1080, 60 fps, 600 frames. A Super Motion port of FFrames' [`low-poly-art`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/low-poly-art).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh low-poly-art
supermotion render nsh.tsx --composition low-poly-art -o low-poly-art.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** The bar heights are computed beforehand (`bars.ts`); FFrames computes them during the render. The owl is read as an SVG file, where FFrames compiles it into the program, which explains its long compile. The title is stored as an outline.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES).
