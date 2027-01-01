# Lottie

A vertical film made of 16 Lottie animations, with synthesised music. 1080x1920, 60 fps, 1080 frames. A Super Motion port of FFrames' [`lottie`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/lottie).

From this folder, get the media (needs Python with NumPy), then render:

```sh
bash ../../fetch-media.sh lottie
supermotion render nsh.tsx --composition lottie -o lottie.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** The two tools use different Lottie players. Our copy of the animations is simplified for our player (`normalize-lottie.py`), and emoji shading and timing differ. The music is made beforehand by `make-soundtrack.py`; FFrames makes it during the render.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES). Animations: Noto Animated Emoji by Google (CC BY 4.0) and lottie-ios samples (Apache 2.0). [Results](../../README.md#all-22-demos).
