# Shaders

<picture><source media="(prefers-reduced-motion: reduce)" srcset="../../images/shaders.webp"><img src="../../images/shaders-motion.webp" alt="a glossy coloured ring turning over moving clouds" width="100%"></picture>

An aurora shader with a ray-marched torus in a card. 1920x1080, 30 fps, 240 frames. A Super Motion port of FFrames' [`shaders`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a/examples/shaders).

From this folder, get the media, then render:

```sh
bash ../../fetch-media.sh shaders
supermotion render nsh.tsx --composition shaders -o shaders.mp4 --renderer gpu --encoder ffmpeg --hardware software --codec h264 --crf 18 --preset veryfast --pixel-format yuv420p
```

**Differs from the original:** The torus shader is rewritten from GLSL to SkSL. Otherwise only text antialiasing differs.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES).
