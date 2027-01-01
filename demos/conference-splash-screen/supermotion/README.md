# Conference splash screen

A sponsor card, then a speaker card, for the FUN OCaml 2025 conference. 1920x1080, 24 fps, 185 frames. A Super Motion port of FFrames' [`conference-splash-screen`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/conference-splash-screen).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh conference-splash-screen
supermotion render nsh.tsx --composition conference-splash-screen -o conference-splash-screen.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** Letter widths are measured beforehand (`assets/metrics.json`). Images are packed into one JSON file by the fetch script. FFrames builds every avatar into its program.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). [Results](../../README.md#all-22-demos).
