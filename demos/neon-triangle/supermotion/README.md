# Neon triangle

<picture><source media="(prefers-reduced-motion: reduce)" srcset="../../images/neon-triangle.webp"><img src="../../images/neon-triangle-motion.webp" alt="a pink neon triangle turning beside a glowing title" width="100%"></picture>

A turning neon triangle from one shader, beside a glowing title. 1920x1080, 60 fps, 360 frames. A Super Motion port of FFrames' [`neon-triangle`](https://github.com/dmtrKovalenko/fframes/tree/a97d5803c4/examples/neon-triangle).

This demo is [measured in all four tools](../../../README.md#demos). From the root of this repository, on Ubuntu 24.04, install Super Motion, then render with the tuned settings:

```sh
sh tools/supermotion/setup.sh
bash tools/supermotion/demos.sh neon-triangle tuned neon-triangle.mp4
```

**Differs from the original:** The shader is the original file. The glow of the title is made from text shadows, where FFrames uses one SVG filter, so its faint edge differs slightly. [NOTES.md](NOTES.md) has the full list.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES).
