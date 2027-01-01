# Ripple

![two koi in a green pond](../../images/ripple.webp)

A koi pond drawn in code, with an ink view that opens and closes. 1080x1350, 48 fps, 576 frames. A Super Motion port of FFrames' [`ripple`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/ripple).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh ripple
supermotion render nsh.tsx --composition ripple -o ripple.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** Same shapes; thin lines are antialiased differently. On the Mac, our 0.2.4 build without the unreleased changes ran out of memory and did not finish it.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES).
