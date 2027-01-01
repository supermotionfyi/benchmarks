# Hello world

![a title, a frame counter and a blue square](../../images/hello-world.webp)

A moving square, a title and a frame readout on a changing background. 1920x1080, 30 fps, 900 frames. A Super Motion port of FFrames' [`hello-world`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/hello-world).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh hello-world
supermotion render nsh.tsx --composition hello-world -o hello-world.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** We compared the source code and found no difference.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES).
