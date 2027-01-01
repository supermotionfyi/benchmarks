# Demos

Three demos are ported to all four tools and measured with the full method. Another 19 are ported to Super Motion only: see [all 22 demos](#all-22-demos).

The scenes in `scenes/` are small and exact. These are real pieces, for 3D, shaders and sound. All were first made for [FFrames](https://github.com/dmtrKovalenko/fframes) by Dmitriy Kovalenko and the FFrames authors, and are used under its [MIT licence](LICENSE-FFRAMES).

[All 22 demos](#all-22-demos) · [Times](#times) · [The three measured demos](#the-three-measured-demos) · [Rules](#rules) · [What is not equal](#what-is-not-equal) · [Media](#media)

## All 22 demos

Every FFrames example we ported to Super Motion, from commit [`32a303c`](https://github.com/dmtrKovalenko/fframes/tree/32a303c906d38e8688fc268ba843d9d7610f129a); the three measured demos are from [`a97d580`](https://github.com/dmtrKovalenko/fframes/tree/a97d5803c4). The pictures are frames and short clips rendered by Super Motion. Click one for its code.

<table>
<tr>
<td width="50%" valign="top"><a href="arm/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="images/arm.webp"><img src="images/arm-motion.webp" alt="a robot arm placing letters on a workshop floor" width="100%"></picture></a><br><a href="arm/supermotion"><b>Robot arm</b></a><br>A jointed robot arm spells a word with solid letters, in a lit 3D workshop with sound.<br><sub>1920x1080, 60 fps, 2216 frames</sub></td>
<td width="50%" valign="top"><a href="neon-triangle/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="images/neon-triangle.webp"><img src="images/neon-triangle-motion.webp" alt="a pink neon triangle turning beside a glowing title" width="100%"></picture></a><br><a href="neon-triangle/supermotion"><b>Neon triangle</b></a><br>A turning neon triangle from one shader, beside a glowing title.<br><sub>1920x1080, 60 fps, 360 frames</sub></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="shaders/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="images/shaders.webp"><img src="images/shaders-motion.webp" alt="a glossy coloured ring turning over moving clouds" width="100%"></picture></a><br><a href="shaders/supermotion"><b>Shaders</b></a><br>An aurora shader with a ray-marched torus in a card.<br><sub>1920x1080, 30 fps, 240 frames</sub></td>
<td width="50%" valign="top"><a href="ripple/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="images/ripple-wide.webp"><img src="images/ripple-motion.webp" alt="two koi in a green pond that turns into an ink drawing" width="100%"></picture></a><br><a href="ripple/supermotion"><b>Ripple</b></a><br>A koi pond drawn in code, with an ink view that opens and closes.<br><sub>1080x1350, 48 fps, 576 frames</sub></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="low-poly-art/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="images/low-poly-art.webp"><img src="images/low-poly-art-motion.webp" alt="an eagle owl drawn from flat triangles, beside moving audio bars" width="100%"></picture></a><br><a href="low-poly-art/supermotion"><b>Low poly art</b></a><br>An owl built from 2394 polygons, with a noisy title and audio bars.<br><sub>1920x1080, 60 fps, 600 frames</sub></td>
<td width="50%" valign="top"><a href="svg-in-3d/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="images/svg-in-3d.webp"><img src="images/svg-in-3d-motion.webp" alt="a 3D monitor turning, with a drawn interface on its screen" width="100%"></picture></a><br><a href="svg-in-3d/supermotion"><b>SVG in 3D</b></a><br>A 3D monitor shows a drawn interface, which holds a 3D cube with a drawn logo.<br><sub>1920x1080, 30 fps, 240 frames</sub></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="signal-lab/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="images/signal-lab.webp"><img src="images/signal-lab-motion.webp" alt="a bar chart growing under the title Give numbers a rhythm" width="100%"></picture></a><br><a href="signal-lab/supermotion"><b>Signal lab</b></a><br>A motion study with product UI, charts and a technical explainer.<br><sub>1920x1080, 30 fps, 720 frames</sub></td>
<td width="50%" valign="top"><a href="captions/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="images/captions.webp"><img src="images/captions-motion.webp" alt="one sentence shown in four caption styles" width="100%"></picture></a><br><a href="captions/supermotion"><b>Captions</b></a><br>One transcript shown in four caption styles.<br><sub>1920x1080, 30 fps, 240 frames</sub></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="hello-world/supermotion"><img src="images/hello-world.webp" alt="a title, a frame counter and a blue square" width="100%"></a><br><a href="hello-world/supermotion"><b>Hello world</b></a><br>A moving square, a title and a frame readout on a changing background.<br><sub>1920x1080, 30 fps, 900 frames</sub></td>
<td width="50%" valign="top"><a href="anamorphic-video/supermotion"><img src="images/anamorphic-video.webp" alt="a white circle on a grid" width="100%"></a><br><a href="anamorphic-video/supermotion"><b>Anamorphic video</b></a><br>A one-second clip with non-square pixels, stretched to its real shape, with a ring that proves it.<br><sub>1280x720, 30 fps, 30 frames</sub></td>
</tr>
</table>

The other 12 show photos, video or artwork that we do not store here, so they have no picture:

| Demo | What it shows |
|---|---|
| [Audio announcement](audio-announce/supermotion) | A voice message with a moving avatar, glowing subtitles and waves that follow the sound.<br><sub>1920x1080, 30 fps, 1418 frames</sub> |
| [Beta](beta/supermotion) | The FFrames beta announcement: seven scenes with code, a phone, a chat and example previews.<br><sub>1920x1080, 60 fps, 1920 frames</sub> |
| [Conference splash screen](conference-splash-screen/supermotion) | A sponsor card, then a speaker card, for the FUN OCaml 2025 conference.<br><sub>1920x1080, 24 fps, 185 frames</sub> |
| [FFrames intro](fframes-intro/supermotion) | The FFrames launch film, cut to music, with shaders, video and text scenes.<br><sub>1920x1080, 60 fps, 7650 frames</sub> |
| [Lottie](lottie/supermotion) | A vertical film made of 16 Lottie animations, with synthesised music.<br><sub>1080x1920, 60 fps, 1080 frames</sub> |
| [Made of motion](made-of-motion/supermotion) | A promo with pixel objects, a carousel, thermal shaders and drawn ink.<br><sub>1440x1080, 24 fps, 489 frames</sub> |
| [Marketing](marketing/supermotion) | An FFrames announcement with audio bars, captions and a code window.<br><sub>1920x1080, 60 fps, 1310 frames</sub> |
| [Pixel memory](pixel-memory/supermotion) | A memorial film for a dog: photo scenes over drifting lights, set to music.<br><sub>1920x1080, 30 fps, 5880 frames</sub> |
| [Podcast](podcast/supermotion) | Three speakers with voice bars beside drawn birds.<br><sub>1920x1080, 60 fps, 3600 frames</sub> |
| [Shader mode](shader-mode/supermotion) | A tour of shader effects, with a catalogue and titles.<br><sub>1920x1080, 30 fps, 932 frames</sub> |
| [Teej podcast](teej-podcast/supermotion) | Two camera recordings side by side with a moving chapter list.<br><sub>1920x1080, 24 fps, 7200 frames</sub> |
| [TikTok](tiktok/supermotion) | A vertical voice clip with audio bars, captions and a goose.<br><sub>1080x1920, 60 fps, 3070 frames</sub> |

## Times

Super Motion against FFrames, measured on 1 January 2027 on two machines. This is a lighter test than the one for [the three measured demos](#the-three-measured-demos).

<p>
<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="../docs/charts/ports-dark-phone.svg">
  <source media="(max-width: 600px)" srcset="../docs/charts/ports-light-phone.svg">
  <source media="(prefers-color-scheme: dark)" srcset="../docs/charts/ports-dark.svg">
  <img src="../docs/charts/ports-light.svg" alt="All 22 demos added up. NVIDIA A100: Super Motion 388.1 s, FFrames 826.2 s with 254.2 s of compile. M3 Max: 101.9 s against 210.2 s with 96.6 s of compile" width="100%">
</picture>
</p>

- One run per demo and tool, so small gaps mean little.
- FFrames compile is a recompile after an edit: the demo's own build output is deleted first, its libraries are already built, and no compiler cache is used. The very first compile, libraries included, takes longer: 102 to 132 s for the three demos we timed.
- Super Motion has no compile step. Bundling the scene is inside its time.
- Both encode with x264, CRF 18, preset `veryfast`, yuv420p, and paint on the GPU.
- Super Motion is 0.2.4 with changes that are not released yet, so these times cannot be repeated with a published build. They will be measured again with the next release. FFrames is 1.5.1-rc.54.

Seconds. Lower is better; the faster total is bold.

**NVIDIA A100** (Google Colab, 12 logical CPUs)

| Demo | Frames | Super Motion | FFrames compile | FFrames render | FFrames total |
|---|---:|---:|---:|---:|---:|
| [anamorphic-video](anamorphic-video/supermotion) | 30 | **0.87** | 6.22 | 1.02 | 7.24 |
| [arm](arm/supermotion) | 2216 | 46.47 | 8.94 | 20.24 | **29.18** |
| [audio-announce](audio-announce/supermotion) | 1418 | **12.94** | 7.06 | 13.34 | 20.40 |
| [beta](beta/supermotion) | 1920 | **17.30** | 6.87 | 21.05 | 27.92 |
| [captions](captions/supermotion) | 240 | **1.67** | 6.49 | 1.82 | 8.31 |
| [conference-splash-screen](conference-splash-screen/supermotion) | 185 | **5.19** | 8.47 | 2.72 | 11.19 |
| [fframes-intro](fframes-intro/supermotion) | 7650 | **77.73** | 9.48 | 76.10 | 85.58 |
| [hello-world](hello-world/supermotion) | 900 | **4.83** | 6.31 | 5.04 | 11.35 |
| [lottie](lottie/supermotion) | 1080 | **11.46** | 6.78 | 8.68 | 15.46 |
| [low-poly-art](low-poly-art/supermotion) | 600 | **3.34** | 91.34 | 4.53 | 95.87 |
| [made-of-motion](made-of-motion/supermotion) | 489 | **9.62** | 13.85 | 17.03 | 30.88 |
| [marketing](marketing/supermotion) | 1310 | **9.18** | 7.14 | 8.72 | 15.86 |
| [neon-triangle](neon-triangle/supermotion) | 360 | **3.13** | 6.18 | 2.63 | 8.82 |
| [pixel-memory](pixel-memory/supermotion) | 5880 | **40.90** | 13.33 | 244.19 | 257.53 |
| [podcast](podcast/supermotion) | 3600 | **13.13** | 6.58 | 14.15 | 20.74 |
| [ripple](ripple/supermotion) | 576 | **19.78** | 7.06 | 31.41 | 38.47 |
| [shader-mode](shader-mode/supermotion) | 932 | **14.45** | 9.58 | 8.32 | 17.89 |
| [shaders](shaders/supermotion) | 240 | **2.89** | 6.30 | 3.13 | 9.43 |
| [signal-lab](signal-lab/supermotion) | 720 | **3.63** | 6.85 | 4.05 | 10.90 |
| [svg-in-3d](svg-in-3d/supermotion) | 240 | 8.95 | 6.49 | 2.38 | **8.87** |
| [teej-podcast](teej-podcast/supermotion) | 7200 | **66.64** | 6.67 | 67.63 | 74.30 |
| [tiktok](tiktok/supermotion) | 3070 | **13.99** | 6.23 | 13.78 | 20.01 |

**Apple M3 Max** (macOS, a laptop in daily use, measured while it was quiet)

| Demo | Frames | Super Motion | FFrames compile | FFrames render | FFrames total |
|---|---:|---:|---:|---:|---:|
| [anamorphic-video](anamorphic-video/supermotion) | 30 | **0.56** | 3.24 | 0.20 | 3.44 |
| [arm](arm/supermotion) | 2216 | 13.50 | 4.34 | 6.91 | **11.25** |
| [audio-announce](audio-announce/supermotion) | 1418 | **3.20** | 2.89 | 2.90 | 5.78 |
| [beta](beta/supermotion) | 1920 | **5.14** | 2.66 | 4.06 | 6.72 |
| [captions](captions/supermotion) | 240 | **0.54** | 2.38 | 0.31 | 2.69 |
| [conference-splash-screen](conference-splash-screen/supermotion) | 185 | **1.75** | 3.42 | 0.73 | 4.15 |
| [fframes-intro](fframes-intro/supermotion) | 7650 | 20.47 | 4.10 | 16.13 | **20.23** |
| [hello-world](hello-world/supermotion) | 900 | **1.38** | 3.09 | 0.78 | 3.87 |
| [lottie](lottie/supermotion) | 1080 | **3.00** | 2.74 | 2.31 | 5.05 |
| [low-poly-art](low-poly-art/supermotion) | 600 | **1.03** | 31.31 | 0.91 | 32.23 |
| [made-of-motion](made-of-motion/supermotion) | 489 | **2.94** | 4.94 | 3.90 | 8.84 |
| [marketing](marketing/supermotion) | 1310 | **2.77** | 2.80 | 3.24 | 6.04 |
| [neon-triangle](neon-triangle/supermotion) | 360 | **1.59** | 2.50 | 0.50 | 3.00 |
| [pixel-memory](pixel-memory/supermotion) | 5880 | **10.50** | 5.20 | 33.11 | 38.30 |
| [podcast](podcast/supermotion) | 3600 | **3.70** | 2.40 | 2.53 | 4.92 |
| [ripple](ripple/supermotion) | 576 | **4.29** | 2.59 | 6.92 | 9.51 |
| [shader-mode](shader-mode/supermotion) | 932 | **4.16** | 3.55 | 1.90 | 5.45 |
| [shaders](shaders/supermotion) | 240 | **0.82** | 2.55 | 0.78 | 3.32 |
| [signal-lab](signal-lab/supermotion) | 720 | **1.11** | 2.53 | 0.70 | 3.23 |
| [svg-in-3d](svg-in-3d/supermotion) | 240 | **1.18** | 2.37 | 0.55 | 2.92 |
| [teej-podcast](teej-podcast/supermotion) | 7200 | **14.64** | 2.42 | 21.50 | 23.93 |
| [tiktok](tiktok/supermotion) | 3070 | **3.67** | 2.59 | 2.78 | 5.37 |

- **Super Motion loses two demos on each machine:** `arm` and `svg-in-3d` on the A100, `arm` and `fframes-intro` on the M3 Max.
- **Without the compile, FFrames is often faster.** Counting only the render, it wins 9 of 22 demos on the A100 and 17 of 22 on the M3 Max.
- `pixel-memory` is the largest single part of FFrames' total on both machines: 258 s and 38 s.
- `low-poly-art` is won mostly on compile time: FFrames compiles the whole drawing into its program.
- On the M3 Max we also ran 0.2.4 without the unreleased changes. It lost `arm`, `audio-announce`, `beta` and `marketing`, and ran out of memory in `ripple`.

Raw data: [results/fframes-demos/2027-01-01.json](../results/fframes-demos/2027-01-01.json).

## The three measured demos

These run in all four tools. [The results are in the main README](../README.md#demos).

| Demo | Size | Frames | What it tests | Original |
|---|---|---:|---|---|
| arm | 1920x1080, 60 fps | 2216 | Jointed robot arm, shadows, bloom, particles, extruded letters, 18 sound tracks | `examples/arm` in FFrames |
| svg-in-3d | 1920x1080, 30 fps | 240 | Vector artwork on surfaces in a 3D scene | `examples/svg-in-3d` in FFrames |
| neon-triangle | 1920x1080, 60 fps | 360 | A full-frame fragment shader with a blurred title | `examples/neon-triangle` in FFrames |

FFrames renders its own unmodified source. The other tools render ports, so FFrames sets the picture and the others follow it.

### Rules

- Everything in `METHODOLOGY.md` and `WORKING.md` applies, with one cold run and 3 measured runs.
- Same frames, size, sound and encoder settings: x264, CRF 18, preset medium, yuv420p, AAC.
- Remotion and HyperFrames have no 3D engine of their own. Both officially support three.js, so both use the same three.js scene in `demos/<name>/three/`, each driven the way its own documentation recommends.
- 3D engines light and filter differently. A port must have the same objects, geometry detail, motion, camera, light count, shadow map size, antialiasing samples and post effects. It does not have to match pixel for pixel. SSIM is published, and visible differences are listed.
- A port must not do less work than the original to be faster, or more work to look slower. Differences in work are listed in the demo's NOTES.md, whichever tool they favour.
- An asset without a clear licence is not used.

## What is not equal

Each port's README lists its differences. These apply to several:

- Several ports read audio spectra, layouts or music worked out beforehand, where FFrames computes them during the render. This favours Super Motion.
- FFrames builds most media into its program; Super Motion reads the files on every run. This favours FFrames.
- FFrames scans the installed fonts in `audio-announce`, `beta`, `conference-splash-screen`, `hello-world`, `marketing`, `pixel-memory` and `teej-podcast`. This favours Super Motion.
- Each tool keeps its own keyframe spacing and sound settings, so file sizes and encoding work differ. FFrames converts colours with BT.601 by default, Super Motion with BT.709.
- FFrames' examples were changed only to use the same encoder settings, to fix the version and history shown in `fframes-intro`, and to build together.

## Media

The 19 ports do not include the original photos, videos, music, fonts or artwork files. `fetch-media.sh` downloads them from FFrames' repository at commit `32a303c` and checks each SHA-256 in [media.tsv](media.tsv):

```sh
bash demos/fetch-media.sh                 # everything, about 320 MB
bash demos/fetch-media.sh captions ripple # only these
```

It needs curl and Python 3, plus ffmpeg for `audio-announce` and NumPy for `lottie`. [ASSETS.md](ASSETS.md) says how the derived files are made. Some of this media has no stated licence, and one font is marked for personal use only, so check before you reuse any of it.
