# Beta

The FFrames beta announcement: seven scenes with code, a phone, a chat and example previews. 1920x1080, 60 fps, 1920 frames. A Super Motion port of FFrames' [`beta`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/beta).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh beta
supermotion render nsh.tsx --composition beta -o beta.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** The audio spectra are computed beforehand and read from `assets/spectra.json`; FFrames computes them during the render. The numbers in the fps counter come from a fixed seed and differ from the original. JetBrains Mono at weight 600 is drawn at 400.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). [Results](../../README.md#all-22-demos).
