# Teej podcast

Two camera recordings side by side with a moving chapter list. 1920x1080, 24 fps, 7200 frames. A Super Motion port of FFrames' [`teej-podcast`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/teej-podcast).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh teej-podcast
supermotion render nsh.tsx --composition teej-podcast -o teej-podcast.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** We compared the source code and found no difference in the picture. The original encodes HEVC; we measured it with x264.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). [Results](../../README.md#all-22-demos).
