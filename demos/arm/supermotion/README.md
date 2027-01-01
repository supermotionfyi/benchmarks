# Robot arm

<picture><source media="(prefers-reduced-motion: reduce)" srcset="../../images/arm.webp"><img src="../../images/arm-motion.webp" alt="a robot arm placing letters on a workshop floor" width="100%"></picture>

A jointed robot arm spells a word with solid letters, in a lit 3D workshop with sound. 1920x1080, 60 fps, 2216 frames. A Super Motion port of FFrames' [`arm`](https://github.com/dmtrKovalenko/fframes/tree/a97d5803c4/examples/arm).

This demo is [measured in all four tools](../../../README.md#demos). From the root of this repository, on Ubuntu 24.04, install Super Motion, then render with the tuned settings:

```sh
sh tools/supermotion/setup.sh
bash tools/supermotion/demos.sh arm tuned arm.mp4
```

**Differs from the original:** The engines light and filter differently. The studio light comes from a picture made beforehand, and the floor reflection uses one blur for the whole floor. The sparks are blurred slightly less in 47 of the 2216 frames. [NOTES.md](NOTES.md) has the full list.

Original by Dmitriy Kovalenko and the FFrames authors, [MIT](../../LICENSE-FFRAMES).
