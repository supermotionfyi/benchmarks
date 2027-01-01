# Podcast

Three speakers with voice bars beside drawn birds. 1920x1080, 60 fps, 3600 frames. A Super Motion port of FFrames' [`podcast`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/podcast).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh podcast
supermotion render nsh.tsx --composition podcast -o podcast.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** The voice bars are approximated from 64 logarithmic bands, not taken from the raw FFT, so their heights differ.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). [Results](../../README.md#all-22-demos).
