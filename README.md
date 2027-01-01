<p>
<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/brand/banner-dark-phone.webp">
  <source media="(max-width: 600px)" srcset="docs/brand/banner-light-phone.webp">
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/brand/banner-dark.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/brand/banner-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/banner-dark-motion.webp">
  <img src="docs/brand/banner-light-motion.webp" alt="Super Motion Benchmarks: a violet runner crosses from one drawing style into another" width="100%">
</picture>
</p>

# Video-from-code benchmarks

Render speed, memory and output checks for four tools that turn code into video: [Super Motion](https://github.com/SuperNSH/supermotion), [Remotion](https://www.remotion.dev), [HyperFrames](https://github.com/heygen-com/hyperframes) and [FFrames](https://github.com/dmtrKovalenko/fframes). Each tool draws the same scenes on the same machine.

**This repository is run by the Super Motion project, so read it with that in mind.** The rules in [METHODOLOGY.md](METHODOLOGY.md) were committed before any result. Raw logs are kept, and scenes where Super Motion loses stay in.

**[supermotion.fyi](https://supermotion.fyi)** · **[Super Motion on GitHub](https://github.com/SuperNSH/supermotion)** · [Results](#results) · [Demos](#made-with-super-motion) · [Run it yourself](#run-it-yourself) · [Every number](#every-number)

## Results

An FFrames video is a Rust program, so it is compiled before it can render. Every FFrames time here is its first compile plus one render, and the compile is the dark part of the bar. Later renders of an unchanged video need no compile. Super Motion, HyperFrames and Remotion have no compile step.

Measured on Google Colab: NVIDIA A100, 12 logical CPUs, 31 December 2026. Times run from starting the command to a finished 1080p H.264 file.

<p>
<picture>
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/charts/time-dark-phone.svg">
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px)" srcset="docs/charts/time-light-phone.svg">
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/charts/time-dark.svg">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/charts/time-light.svg">
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/charts/time-dark-phone.webp">
  <source media="(max-width: 600px)" srcset="docs/charts/time-light-phone.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/time-dark.webp">
  <img src="docs/charts/time-light.webp" alt="Time for five scenes, tuned: Super Motion 45.56 s, HyperFrames 95.35 s, Remotion 110.49 s, FFrames 132.70 s with 87.17 s of compile" width="100%">
</picture>
</p>

<p>
<picture>
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/charts/first-dark-phone.svg">
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px)" srcset="docs/charts/first-light-phone.svg">
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/charts/first-dark.svg">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/charts/first-light.svg">
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/charts/first-dark-phone.webp">
  <source media="(max-width: 600px)" srcset="docs/charts/first-light-phone.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/first-dark.webp">
  <img src="docs/charts/first-light.webp" alt="First render of three demos. arm: Super Motion 58.04 s, FFrames 178.43 s with 132.18 s of compile. svg-in-3d: 5.48 s against 132.76 s. neon-triangle: 6.72 s against 107.81 s" width="100%">
</picture>
</p>

<p>
<picture>
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/charts/memory-dark-phone.svg">
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px)" srcset="docs/charts/memory-light-phone.svg">
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/charts/memory-dark.svg">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/charts/memory-light.svg">
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/charts/memory-dark-phone.webp">
  <source media="(max-width: 600px)" srcset="docs/charts/memory-light-phone.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/memory-dark.webp">
  <img src="docs/charts/memory-light.webp" alt="Peak memory in the heaviest scene of each tool: Super Motion 2.6 GiB, FFrames 8.7 GiB, HyperFrames 3.4 GiB, Remotion 4.0 GiB" width="100%">
</picture>
</p>

<p>
<picture>
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/charts/disk-dark-phone.svg">
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px)" srcset="docs/charts/disk-light-phone.svg">
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/charts/disk-dark.svg">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/charts/disk-light.svg">
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/charts/disk-dark-phone.webp">
  <source media="(max-width: 600px)" srcset="docs/charts/disk-light-phone.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/disk-dark.webp">
  <img src="docs/charts/disk-light.webp" alt="Disk space without FFmpeg, plus the FFmpeg each tool brings: Super Motion 0.13 + 0.36 GB, FFrames 2.03 + 1.34 GB, HyperFrames 0.45 GB with the system's FFmpeg, Remotion 0.56 + 0.03 GB" width="100%">
</picture>
</p>

- Super Motion is first in all five scenes and in all three larger demos.
- It is also first in all 22 of FFrames' own demos that we ported, one run each: 388 s in total against 3,679 s. [Every demo](demos/README.md#times).
- For the five scenes, Super Motion is 2.9 times faster than FFrames, 2.1 times faster than HyperFrames and 2.4 times faster than Remotion. On default settings it is 2.9, 2.1 and 4.9 times.
- The tables under [Every number](#every-number) list FFrames' compile and render separately.
- In `title`, HyperFrames uses a little less memory than Super Motion: 1.2 GiB against 1.3 GiB.
- HyperFrames 0.10.84 cannot set the x264 preset. It uses `faster`, which is less work than the `medium` the others use, so its times are flattered slightly.

## Made with Super Motion

Rendered by Super Motion from the ports in [demos](demos/README.md). Click one for its code. The originals are FFrames' own examples, by Dmitriy Kovalenko and the FFrames authors, used under their [MIT licence](demos/LICENSE-FFRAMES).

<a href="demos/arm/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="demos/images/arm.webp"><img src="demos/images/arm-motion.webp" alt="a robot arm placing letters on a workshop floor" width="100%"></picture></a>

<table>
<tr>
<td width="50%" valign="top"><a href="demos/neon-triangle/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="demos/images/neon-triangle.webp"><img src="demos/images/neon-triangle-motion.webp" alt="a pink neon triangle turning beside a glowing title" width="100%"></picture></a><br><a href="demos/neon-triangle/supermotion">Neon triangle</a></td>
<td width="50%" valign="top"><a href="demos/shaders/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="demos/images/shaders.webp"><img src="demos/images/shaders-motion.webp" alt="a glossy coloured ring turning over moving clouds" width="100%"></picture></a><br><a href="demos/shaders/supermotion">Shaders</a></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="demos/move-play"><picture><source media="(prefers-reduced-motion: reduce)" srcset="demos/images/move-play.webp"><img src="demos/images/move-play-motion.webp" alt="3D letters drop onto a shelf and spell MOVE, burst away, and land again as PLAY" width="100%"></picture></a><br><a href="demos/move-play">Move, play</a>, made for this page</td>
<td width="50%" valign="top"><a href="demos/ripple/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="demos/images/ripple-wide.webp"><img src="demos/images/ripple-motion.webp" alt="two koi in a green pond that turns into an ink drawing" width="100%"></picture></a><br><a href="demos/ripple/supermotion">Ripple</a></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="demos/svg-in-3d/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="demos/images/svg-in-3d.webp"><img src="demos/images/svg-in-3d-motion.webp" alt="a 3D monitor turning, with a drawn interface on its screen" width="100%"></picture></a><br><a href="demos/svg-in-3d/supermotion">SVG in 3D</a></td>
<td width="50%" valign="top"><a href="demos/signal-lab/supermotion"><picture><source media="(prefers-reduced-motion: reduce)" srcset="demos/images/signal-lab.webp"><img src="demos/images/signal-lab-motion.webp" alt="a bar chart growing under the title Give numbers a rhythm" width="100%"></picture></a><br><a href="demos/signal-lab/supermotion">Signal lab</a></td>
</tr>
</table>

[See all 22 demos](demos/README.md#all-22-demos).

## Run it yourself

On Ubuntu 24.04 with Node.js 22.19 or newer, ffmpeg and an NVIDIA GPU:

```sh
git clone https://github.com/supermotionfyi/benchmarks
cd benchmarks
bash reproduce.sh
```

It installs all four tools, runs everything one render at a time and writes a report to `results/`. On the machine above it took about two and a half hours.

The three [demos](#demos) have their own command. `SUPERMOTION_NEXT=1` compiles the Super Motion version their results use:

```sh
SUPERMOTION_NEXT=1 bash reproduce-demos.sh
```

For the `veryfast` table:

```sh
DEMO_X264_PRESET=veryfast SUPERMOTION_NEXT=1 bash reproduce-demos.sh --tracks tuned
```

Tool versions are pinned, by lockfile or by commit and SHA-256. The exception is Super Motion's ready-made program: it comes from the `latest` build, which changes over time. The script warns if that is no longer the build measured here (`dcedc414`). To compile that exact commit instead, put `SUPERMOTION_FROM_SOURCE=1` in front of either command.

Think a tool is set up badly? Open a pull request against its folder in [`tools/`](tools). [CONTRIBUTING.md](CONTRIBUTING.md) says what to include.

## Where things are

| Path | What is in it |
|---|---|
| [METHODOLOGY.md](METHODOLOGY.md) | The rules, and every change to them with its reason |
| [scenes/](scenes) | The exact description of the five scenes |
| [tools/](tools) | Each tool's version of the scenes, its settings and its notes |
| [demos/](demos/README.md) | The three larger demos for all four tools, and 19 more Super Motion ports |
| [harness/](harness/README.md) | The scripts that measure, compare and report |
| [results/](results) | Raw logs, run files and reports |
| [docs/charts.py](docs/charts.py) | Draws the still charts from `results/` and writes the numbers for the animated ones |
| [docs/charts/supermotion/](docs/charts/supermotion) | The animated charts on this page, made with Super Motion. `render.py` renders them |
| [TODO.md](TODO.md) | Planned: hardware encoding on an NVIDIA L4 |

## Every number

### Scenes

Seconds. FFrames' total is its first compile plus the render. Lower is better; the fastest is bold.

<p>
<picture>
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/charts/scenes-dark-phone.svg">
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px)" srcset="docs/charts/scenes-light-phone.svg">
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/charts/scenes-dark.svg">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/charts/scenes-light.svg">
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/charts/scenes-dark-phone.webp">
  <source media="(max-width: 600px)" srcset="docs/charts/scenes-light-phone.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/charts/scenes-dark.webp">
  <img src="docs/charts/scenes-light.webp" alt="Time for each scene, tuned. Super Motion is first in all five: title 1.65 s, cards 5.73 s, effects 5.32 s, footage 13.77 s, long 19.10 s. The table below has every value" width="100%">
</picture>
</p>

The five scenes are one FFrames program. Its compile of 87.17 s is the same for each scene, and the total counts it once.

<details>
<summary>Tuned: the fastest settings found for each tool in a sweep of up to 8 candidates</summary>

| Scene | Frames | Super Motion | FFrames compile | FFrames render | FFrames total | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|---:|---:|
| title | 150 | **1.65** | 87.17 | 2.51 | 89.68 | 7.88 | 6.42 |
| cards | 150 | **5.73** | 87.17 | 6.11 | 93.28 | 10.12 | 11.43 |
| effects | 150 | **5.32** | 87.17 | 5.77 | 92.94 | 9.18 | 14.71 |
| footage | 300 | **13.77** | 87.17 | 13.80 | 100.97 | 21.71 | 31.52 |
| long | 1800 | **19.10** | 87.17 | 17.35 | 104.52 | 46.47 | 46.41 |
| **Total** | 2550 | **45.56** | 87.17 | 45.53 | 132.70 | 95.35 | 110.49 |

</details>

<details>
<summary>Default: each tool's own settings, apart from the shared encoder settings</summary>

| Scene | Frames | Super Motion | FFrames compile | FFrames render | FFrames total | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|---:|---:|
| title | 150 | **2.41** | 87.17 | 2.55 | 89.72 | 8.11 | 24.02 |
| cards | 150 | **5.47** | 87.17 | 6.94 | 94.11 | 11.00 | 28.92 |
| effects | 150 | **5.33** | 87.17 | 6.34 | 93.51 | 9.90 | 47.31 |
| footage | 300 | **14.57** | 87.17 | 15.31 | 102.48 | 22.43 | 58.66 |
| long | 1800 | **19.60** | 87.17 | 16.90 | 104.07 | 47.01 | 73.18 |
| **Total** | 2550 | **47.37** | 87.17 | 48.05 | 135.22 | 98.44 | 232.09 |

</details>

In the sweep, FFrames crashed once in `cards` with 6 encoder threads. That setting was not chosen.

### Memory

<details>
<summary>Peak memory in GiB, tuned, for the whole process tree</summary>

| Scene | Super Motion | FFrames | HyperFrames | Remotion |
|---|---:|---:|---:|---:|
| title | 1.3 | 2.8 | 1.2 | 2.0 |
| cards | 1.4 | 3.0 | 1.8 | 2.2 |
| effects | 1.7 | 2.9 | 1.7 | 2.5 |
| footage | 2.6 | 5.4 | 3.4 | 4.0 |
| long | 1.6 | 8.7 | 2.0 | 2.1 |

</details>

### Setup cost

Installs from an empty folder and empty caches, downloads included. Every tool needs ffmpeg, so it has its own column. This benchmark's test files are left out.

| Tool | Install, first compile included (s) | Disk without ffmpeg (GB) | Its ffmpeg (GB) |
|---|---:|---:|---:|
| Super Motion | 9.5 | 0.13 | 0.36 |
| FFrames | 99.7 | 2.03 | 1.34 |
| HyperFrames | 12.2 | 0.45 | uses the system's |
| Remotion | 12.1 | 0.56 | 0.03 |

An FFrames video is a Rust program, so it needs a Rust toolchain and a compile before the first render. The others are installed ready-made and read the scene files. Super Motion needs ffmpeg 9.1 or newer, and Ubuntu 24.04 has 6.1, so its setup downloads one; with 9.1 already installed it needs only the first figure. FFrames links ffmpeg into the video program, and its figure is the downloaded archives and the build folder of its ffmpeg crate. Remotion brings a small build of its own.

### Demos

Three larger pieces: a robot arm, vector artwork in 3D and a shader. All three are FFrames' own demos, rebuilt in the other tools ([rules and differences](demos/README.md)). Same machine and method.

First render, compile included, in seconds. Lower is better; the fastest is bold.

| Demo | Super Motion (next version) | FFrames compile | FFrames render | FFrames total | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|---:|
| arm | **58.04** | 132.18 | 46.25 | 178.43 | 78.09 | 78.77 |
| svg-in-3d | **5.48** | 128.21 | 4.55 | 132.76 | 13.26 | 15.67 |
| neon-triangle | **6.72** | 102.17 | 5.63 | 107.81 | 13.87 | 12.57 |

- Super Motion is first in all three. The render column shows FFrames' render by itself.
- In the arm, tuned, FFrames uses the most memory: 6.8 GiB at its peak. Super Motion uses 2.3 GiB, HyperFrames 3.3 GiB and Remotion 3.2 GiB.
- The Super Motion column is unreleased work: 0.2.3 with [this patch](tools/supermotion/next.patch). It ran about four hours after the others, on the same machine. Released 0.2.3, tuned, took 132.46 s, 12.84 s and 6.64 s, and one of its three measured arm renders failed.
- Two scene files changed between those runs. The 3D demos now use 4x antialiasing like the other tools, where they drew four times the pixels before, and the arm keeps its particle data in `computed`. That lets Super Motion run the scene's code on several threads. It also slightly shortens the blur on the sparks in 47 of the 2216 frames. Without `computed`, the arm took 52.17 s with `veryfast`.
- Super Motion's tuned setting came from one sweep pass and turned out slightly slower than its default.

<details>
<summary>Every setting, and the size of the arm video</summary>

**Tuned**

| Demo | Frames | Super Motion (next version) | FFrames compile | FFrames render | FFrames total | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|---:|---:|
| arm | 2216 | **58.04** | 132.18 | 46.25 | 178.43 | 78.09 | 78.77 |
| svg-in-3d | 240 | **5.48** | 128.21 | 4.55 | 132.76 | 13.26 | 15.67 |
| neon-triangle | 360 | **6.72** | 102.17 | 5.63 | 107.81 | 13.87 | 12.57 |

**Default**

| Demo | Frames | Super Motion (next version) | FFrames compile | FFrames render | FFrames total | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|---:|---:|
| arm | 2216 | **55.75** | 132.18 | 46.37 | 178.55 | 78.93 | 97.65 |
| svg-in-3d | 240 | **5.14** | 128.21 | 4.65 | 132.86 | 14.51 | 35.11 |
| neon-triangle | 360 | **6.48** | 102.17 | 5.54 | 107.71 | 14.82 | 30.63 |

**Tuned, x264 preset `veryfast`**

Preset `medium` above, `veryfast` here. HyperFrames cannot set the preset and uses `faster` in every table.

| Demo | Frames | Super Motion (next version) | FFrames compile | FFrames render | FFrames total | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|---:|---:|
| arm | 2216 | **38.05** | 132.18 | 21.85 | 154.03 | 78.86 | 63.34 |
| svg-in-3d | 240 | **3.96** | 128.21 | 3.10 | 131.31 | 13.64 | 16.15 |
| neon-triangle | 360 | **4.41** | 102.17 | 3.44 | 105.61 | 14.20 | 10.49 |

Size of the arm video in MB:

| Preset | Super Motion | FFrames | HyperFrames | Remotion |
|---|---:|---:|---:|---:|
| medium | 25.6 | 36.8 | 36.5 | 29.8 |
| veryfast | 21.6 | 33.4 | 36.5 | 25.4 |

</details>

Raw data: [all four tools, with Super Motion 0.2.3](results/demos/c84544c9ddb2-2026-12-31-1524/benchmark/report/report.md), [Super Motion's next version](results/demos/c84544c9ddb2-2026-12-31-1934/benchmark/report/report.md), [`veryfast`](results/demos/c84544c9ddb2-2026-12-31-veryfast/benchmark/report/report.md), [`veryfast` without `computed`](results/demos/c84544c9ddb2-2026-12-31-veryfast-no-computed/benchmark/report/report.md) and [FFrames' compile times](results/demos/c84544c9ddb2-2026-12-31-1524/benchmark/report/compile.md).

### Raw data

- [Full report](results/c84544c9ddb2-2026-12-31-1002/benchmark/report/report.md): every scene, chart, sweep, encoder setting and run order.
- [Picture comparison](results/c84544c9ddb2-2026-12-31-1002/benchmark/compare/compare.md): the same 10 frames from each tool, side by side. Every pair is above 0.95 SSIM.
- [Setup cost, 3 passes](results/setup-cost/), with [newer passes for Super Motion](results/setup-cost-supermotion/) and [how the disk space was split](results/setup-cost-supermotion/disk-split.json). These replace the setup table in the full report; [METHODOLOGY.md](METHODOLOGY.md#changes) says why.

The rendered videos are not in the repository because of their size. Their SHA-256 sums are in the run files.

## Credits

The banner, the charts and the demo pictures on this page are rendered by Super Motion. Source: [the banner](docs/brand/supermotion), [the charts](docs/charts/supermotion) and [the demos](demos/README.md).

FFrames and its examples are by Dmitriy Kovalenko and the FFrames authors, under the [MIT licence](demos/LICENSE-FFRAMES). [demos/ASSETS.md](demos/ASSETS.md) lists the fonts, sounds and pictures of the demos with their licences. The scenes use Inter, under the [SIL Open Font License](assets/fonts/Inter-OFL.txt).
