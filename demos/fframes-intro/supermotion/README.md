# FFrames intro

The FFrames launch film, cut to music, with shaders, video and text scenes. 1920x1080, 60 fps, 7650 frames. A Super Motion port of FFrames' [`fframes-intro`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/fframes-intro).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh fframes-intro
supermotion render nsh.tsx --composition fframes-intro -o fframes-intro.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** Some shadows of the original are missing. The film shows a version and git history: both are fixed to `v1.4.4` and one commit, and our measured FFrames build was set to the same. FFrames also runs a limiter on the sound. The benchmark numbers shown inside the film are FFrames' own.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). [Results](../../README.md#all-22-demos).
