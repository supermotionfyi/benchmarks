# Made of motion

A promo with pixel objects, a carousel, thermal shaders and drawn ink. 1440x1080, 24 fps, 489 frames. A Super Motion port of FFrames' [`made-of-motion`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/made-of-motion).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh made-of-motion
supermotion render nsh.tsx --composition made-of-motion -o made-of-motion.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** We compared the source code and found no difference; it reads the same media. The FFrames version is itself an adaptation of a film by Jordan Watkins, and its picture and sound come from that film.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). [Results](../../README.md#all-22-demos).
