# Audio announcement

A voice message with a moving avatar, glowing subtitles and waves that follow the sound. 1920x1080, 30 fps, 1418 frames. A Super Motion port of FFrames' [`audio-announce`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/audio-announce).

From this folder, get the media (needs ffmpeg), then render:

```sh
bash ../../fetch-media.sh audio-announce
supermotion render nsh.tsx --composition audio-announce -o audio-announce.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** The waves are approximated from 64 logarithmic bands, not taken from the raw FFT, so their shapes differ. The sound is copied out of `video.mp4` beforehand, where FFrames opens the whole video. FFrames limits itself to 4 GPU pipelines here, which favours Super Motion.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). [Results](../../README.md#all-22-demos).
