# Shader mode

A tour of shader effects, with a catalogue and titles. 1920x1080, 30 fps, 932 frames. A Super Motion port of FFrames' [`shader-mode`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/shader-mode).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh shader-mode
supermotion render nsh.tsx --composition shader-mode -o shader-mode.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** FFrames' repository lacks the sound file and one video. Both tools used a silent track, made by the fetch script, and the still picture in place of the video.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). Parts of the shaders are by Shader Effects Inc. ([MIT](LICENSE-SHADER-EFFECTS)). [Results](../../README.md#all-22-demos).
