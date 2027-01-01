# SVG in 3D

<picture><source media="(prefers-reduced-motion: reduce)" srcset="../../images/svg-in-3d.webp"><img src="../../images/svg-in-3d-motion.webp" alt="a 3D monitor turning, with a drawn interface on its screen" width="100%"></picture>

A 3D monitor shows a drawn interface, which holds a 3D cube with a drawn logo. 1920x1080, 30 fps, 240 frames. A Super Motion port of FFrames' [`svg-in-3d`](https://github.com/dmtrKovalenko/fframes/tree/a97d5803c4/examples/svg-in-3d).

This demo is [measured in all four tools](../../../README.md#demos). From the root of this repository, on Ubuntu 24.04, install Super Motion, then render with the tuned settings:

```sh
sh tools/supermotion/setup.sh
bash tools/supermotion/demos.sh svg-in-3d tuned svg-in-3d.mp4
```

**Differs from the original:** The studio light and the text edges differ slightly. This port shows the whole shadow on the floor, where the original cuts part of it off. [NOTES.md](NOTES.md) has the full list.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES).
