# Pixel memory

A memorial film for a dog: photo scenes over drifting lights, set to music. 1920x1080, 30 fps, 5880 frames. A Super Motion port of FFrames' [`pixel-memory`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/pixel-memory).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh pixel-memory
supermotion render nsh.tsx --composition pixel-memory -o pixel-memory.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** Scene order and photos were recorded from the original (seed 48), but positions and angles come from another random generator and differ. One photo is a stand-in, because the original's was not known. Indie Flower is used for the captions. FFrames loads about 260 files, this port only the 58 photos it shows, which favours Super Motion.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). [Results](../../README.md#all-22-demos).
