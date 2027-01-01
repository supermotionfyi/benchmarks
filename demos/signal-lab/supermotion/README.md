# Signal lab

<picture><source media="(prefers-reduced-motion: reduce)" srcset="../../images/signal-lab.webp"><img src="../../images/signal-lab-motion.webp" alt="a bar chart growing under the title Give numbers a rhythm" width="100%"></picture>

A motion study with product UI, charts and a technical explainer. 1920x1080, 30 fps, 720 frames. A Super Motion port of FFrames' [`signal-lab`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/signal-lab).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh signal-lab
supermotion render nsh.tsx --composition signal-lab -o signal-lab.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** We compared the source code and found no difference.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES).
