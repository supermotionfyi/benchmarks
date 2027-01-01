# Anamorphic video

![a white circle on a grid](../../images/anamorphic-video.webp)

A one-second clip with non-square pixels, stretched to its real shape, with a ring that proves it. 1280x720, 30 fps, 30 frames. A Super Motion port of FFrames' [`anamorphic-video`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/anamorphic-video).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh anamorphic-video
supermotion render nsh.tsx --composition anamorphic-video -o anamorphic-video.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** We compared the source code and found no difference. At one second, start-up time is most of the render.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES).
