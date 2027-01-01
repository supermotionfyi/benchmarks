# Demos

Three demos are ported to all four tools and measured with the full method. Another 19 are ported to Super Motion only: see [all 22 demos](#all-22-demos).

The scenes in `scenes/` are small and exact. These are real pieces, for 3D, shaders and sound.

| Demo | Size | Frames | What it tests | Original |
|---|---|---:|---|---|
| arm | 1920x1080, 60 fps | 2216 | Jointed robot arm, shadows, bloom, particles, extruded letters, 18 sound tracks | `examples/arm` in FFrames |
| svg-in-3d | 1920x1080, 30 fps | 240 | Vector artwork on surfaces in a 3D scene | `examples/svg-in-3d` in FFrames |
| neon-triangle | 1920x1080, 60 fps | 360 | A full-frame fragment shader with a blurred title | `examples/neon-triangle` in FFrames |

All three were first made for FFrames by its authors and are used under its MIT licence. FFrames renders its own unmodified source. The other tools render ports, so FFrames sets the picture and the others follow it.

## Rules
- Everything in `METHODOLOGY.md` and `WORKING.md` applies, with one cold run and 3 measured runs.
- Same frames, size, sound and encoder settings: x264, CRF 18, preset medium, yuv420p, AAC.
- Remotion and HyperFrames have no 3D engine of their own. Both officially support three.js, so both use the same three.js scene in `demos/<name>/three/`, each driven the way its own documentation recommends.
- 3D engines light and filter differently. A port must have the same objects, geometry detail, motion, camera, light count, shadow map size, antialiasing samples and post effects. It does not have to match pixel for pixel. SSIM is published, and visible differences are listed.
- A port must not do less work than the original to be faster, or more work to look slower. Differences in work are listed in the demo's NOTES.md, whichever tool they favour.
- An asset without a clear licence is not used.

## All 22 demos

Every FFrames example we ported to Super Motion, from commit [`32a303c`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a): [anamorphic-video](anamorphic-video/supermotion), [arm](arm/supermotion), [audio-announce](audio-announce/supermotion), [beta](beta/supermotion), [captions](captions/supermotion), [conference-splash-screen](conference-splash-screen/supermotion), [fframes-intro](fframes-intro/supermotion), [hello-world](hello-world/supermotion), [lottie](lottie/supermotion), [low-poly-art](low-poly-art/supermotion), [made-of-motion](made-of-motion/supermotion), [marketing](marketing/supermotion), [neon-triangle](neon-triangle/supermotion), [pixel-memory](pixel-memory/supermotion), [podcast](podcast/supermotion), [ripple](ripple/supermotion), [shader-mode](shader-mode/supermotion), [shaders](shaders/supermotion), [signal-lab](signal-lab/supermotion), [svg-in-3d](svg-in-3d/supermotion), [teej-podcast](teej-podcast/supermotion), [tiktok](tiktok/supermotion).

Times against FFrames for the whole set will be added with the next Super Motion release, so that anyone can repeat them.

### What is not equal

Each port's README lists its differences. These apply to several:

- Several ports read audio spectra, layouts or music worked out beforehand, where FFrames computes them during the render. This favours Super Motion.
- FFrames builds most media into its program; Super Motion reads the files on every run. This favours FFrames.
- FFrames scans the installed fonts in `audio-announce`, `beta`, `conference-splash-screen`, `hello-world`, `marketing`, `pixel-memory` and `teej-podcast`. This favours Super Motion.
- Each tool keeps its own keyframe spacing and sound settings, so file sizes and encoding work differ. FFrames converts colours with BT.601 by default, Super Motion with BT.709.
- FFrames' examples were changed only to use the same encoder settings, to fix the version and history shown in `fframes-intro`, and to build together.

### Media

The 19 ports do not include the original photos, videos, music, fonts or artwork files. `fetch-media.sh` downloads them from FFrames' repository at the commit above and checks each SHA-256 in [media.tsv](media.tsv):

```sh
bash demos/fetch-media.sh                 # everything, about 320 MB
bash demos/fetch-media.sh captions ripple # only these
```

It needs curl and Python 3, plus ffmpeg for `audio-announce` and NumPy for `lottie`. [ASSETS.md](ASSETS.md) says how the derived files are made. Some of this media has no stated licence, and one font is marked for personal use only, so check before you reuse any of it.
