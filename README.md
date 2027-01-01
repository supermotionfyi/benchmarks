# Video-from-code benchmarks

Render speed, memory and output checks for four tools that turn code into video: [Super Motion](https://github.com/SuperNSH/supermotion), [Remotion](https://www.remotion.dev), [HyperFrames](https://github.com/heygen-com/hyperframes) and [FFrames](https://github.com/dmtrKovalenko/fframes).

This repository is run by the Super Motion project, so read it with that in mind. The rules in [METHODOLOGY.md](METHODOLOGY.md) were committed before any result. Raw logs are kept, and scenes where Super Motion loses stay in.

## Made with Super Motion

Frames rendered by Super Motion from the ports in [demos](demos/README.md#all-22-demos). Click one for its code. The originals are FFrames' own examples, by Dmitriy Kovalenko and the FFrames authors, used under their [MIT licence](demos/LICENSE-FFRAMES).

<a href="demos/arm/supermotion"><img src="demos/images/arm.webp" alt="a robot arm placing letters on a workshop floor" width="100%"></a>

<table>
<tr><td width="33%"><a href="demos/neon-triangle/supermotion"><img src="demos/images/neon-triangle.webp" alt="a pink neon triangle beside a glowing title"></a><br><a href="demos/neon-triangle/supermotion">neon-triangle</a></td><td width="33%"><a href="demos/shaders/supermotion"><img src="demos/images/shaders.webp" alt="a glossy coloured ring over blue clouds"></a><br><a href="demos/shaders/supermotion">shaders</a></td><td width="33%"><a href="demos/low-poly-art/supermotion"><img src="demos/images/low-poly-art.webp" alt="an eagle owl drawn from flat triangles"></a><br><a href="demos/low-poly-art/supermotion">low-poly-art</a></td></tr>
<tr><td width="33%"><a href="demos/ripple/supermotion"><img src="demos/images/ripple-wide.webp" alt="two koi in a green pond"></a><br><a href="demos/ripple/supermotion">ripple</a></td><td width="33%"><a href="demos/svg-in-3d/supermotion"><img src="demos/images/svg-in-3d.webp" alt="a monitor in 3D showing a drawn interface"></a><br><a href="demos/svg-in-3d/supermotion">svg-in-3d</a></td><td width="33%"><a href="demos/signal-lab/supermotion"><img src="demos/images/signal-lab.webp" alt="a bar chart with the title Give numbers a rhythm"></a><br><a href="demos/signal-lab/supermotion">signal-lab</a></td></tr>
</table>

## Results

Google Colab, NVIDIA A100, 12 logical CPUs, 31 December 2026. Seconds from starting the command to a finished 1080p H.264 file, median of 5 runs, one render at a time. Lower is better; the fastest is bold. All 240 renders finished.

**Tuned:** the fastest settings found for each tool in a sweep of up to 8 candidates.

| Scene | Frames | Super Motion | FFrames | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|
| title | 150 | **1.65** | 2.85 | 7.88 | 6.42 |
| cards | 150 | **5.73** | 6.44 | 10.12 | 11.43 |
| effects | 150 | **5.32** | 6.10 | 9.18 | 14.71 |
| footage | 300 | **13.77** | 14.13 | 21.71 | 31.52 |
| long | 1800 | 19.10 | **17.69** | 46.47 | 46.41 |
| **Total** | 2550 | 45.56 | 47.20 | 95.35 | 110.49 |
| FFrames total without its compile check | | | 45.53 | | |

**Default:** each tool's own settings, apart from the shared encoder settings.

| Scene | Frames | Super Motion | FFrames | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|
| title | 150 | **2.41** | 2.88 | 8.11 | 24.02 |
| cards | 150 | **5.47** | 7.28 | 11.00 | 28.92 |
| effects | 150 | **5.33** | 6.68 | 9.90 | 47.31 |
| footage | 300 | **14.57** | 15.63 | 22.43 | 58.66 |
| long | 1800 | 19.60 | **17.23** | 47.01 | 73.18 |
| **Total** | 2550 | 47.37 | 49.70 | 98.44 | 232.09 |
| FFrames total without its compile check | | | 48.05 | | |

- Super Motion is fastest in four scenes and FFrames is fastest in `long`, on both tracks. Overall the two are close: with FFrames' compile check taken out (about 0.3 s each time, while `cargo` confirms nothing changed), their tuned totals are the same to within 0.1 s.
- Tuned, Super Motion's total is 2.1 times faster than HyperFrames and 2.4 times faster than Remotion. On default settings it is 2.1 and 4.9 times.
- HyperFrames 0.10.84 cannot set the x264 preset. It uses `faster`, which is less work than the `medium` the others use, so its times are flattered slightly.
- In the sweep, FFrames crashed once in `cards` with 6 encoder threads. That setting was not chosen.

### Memory

Peak memory in GiB, tuned, for the whole process tree.

| Scene | Super Motion | FFrames | HyperFrames | Remotion |
|---|---:|---:|---:|---:|
| title | 1.3 | 2.8 | 1.2 | 2.0 |
| cards | 1.4 | 3.0 | 1.8 | 2.2 |
| effects | 1.7 | 2.9 | 1.7 | 2.5 |
| footage | 2.6 | 5.4 | 3.4 | 4.0 |
| long | 1.6 | 8.7 | 2.0 | 2.1 |

### Setup cost

Median of 3 installs from an empty folder and empty caches, downloads included. Every tool needs ffmpeg, so it has its own column. This benchmark's test files are left out.

| Tool | Install, first compile included (s) | Extra compile time after changing one line (s) | Disk without ffmpeg (GB) | Its ffmpeg (GB) |
|---|---:|---:|---:|---:|
| Super Motion | 9.5 | no compile step | 0.13 | 0.36 |
| FFrames | 99.7 | 0.86 | 2.03 | 1.34 |
| HyperFrames | 12.2 | no compile step | 0.45 | uses the system's |
| Remotion | 12.1 | no compile step | 0.56 | 0.03 |

An FFrames video is a Rust program, so it needs a Rust toolchain and a compile before the first render. The others are installed ready-made and read the scene files. Super Motion needs ffmpeg 9.1 or newer, and Ubuntu 24.04 has 6.1, so its setup downloads one; with 9.1 already installed it needs only the first figure. FFrames links ffmpeg into the video program, and its figure is the downloaded archives and the build folder of its ffmpeg crate. Remotion brings a small build of its own.

### Raw data

- [Full report](results/c84544c9ddb2-2026-12-31-1002/benchmark/report/report.md): every scene, chart, sweep, encoder setting and run order.
- [Picture comparison](results/c84544c9ddb2-2026-12-31-1002/benchmark/compare/compare.md): the same 10 frames from each tool, side by side. Every pair is above 0.95 SSIM.
- [Setup cost, 3 passes](results/setup-cost/), with [newer passes for Super Motion](results/setup-cost-supermotion/) and [how the disk space was split](results/setup-cost-supermotion/disk-split.json). These replace the setup table in the full report; [METHODOLOGY.md](METHODOLOGY.md#changes) says why.

The rendered videos are not in the repository because of their size. Their SHA-256 sums are in the run files.

## Demos

Three larger pieces: a robot arm, vector artwork in 3D and a shader. All three are FFrames' own demos, rebuilt in the other tools ([rules and differences](demos/README.md)). Same machine and method, median of 3 runs.

**Tuned**

| Demo | Frames | Super Motion (next version) | FFrames | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|
| arm | 2216 | 58.04 | **46.25** | 78.09 | 78.77 |
| svg-in-3d | 240 | 5.48 | **4.55** | 13.26 | 15.67 |
| neon-triangle | 360 | 6.72 | **5.63** | 13.87 | 12.57 |

**Default**

| Demo | Frames | Super Motion (next version) | FFrames | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|
| arm | 2216 | 55.75 | **46.37** | 78.93 | 97.65 |
| svg-in-3d | 240 | 5.14 | **4.65** | 14.51 | 35.11 |
| neon-triangle | 360 | 6.48 | **5.54** | 14.82 | 30.63 |

**Tuned, x264 preset `veryfast`**

Preset `medium` above, `veryfast` here. HyperFrames cannot set the preset and uses `faster` in every table.

| Demo | Frames | Super Motion (next version) | FFrames | HyperFrames | Remotion |
|---|---:|---:|---:|---:|---:|
| arm | 2216 | 38.05 | **21.85** | 78.86 | 63.34 |
| svg-in-3d | 240 | 3.96 | **3.10** | 13.64 | 16.15 |
| neon-triangle | 360 | 4.41 | **3.44** | 14.20 | 10.49 |

Size of the arm video in MB:

| Preset | Super Motion | FFrames | HyperFrames | Remotion |
|---|---:|---:|---:|---:|
| medium | 25.6 | 36.8 | 36.5 | 29.8 |
| veryfast | 21.6 | 33.4 | 36.5 | 25.4 |

- FFrames is fastest in every demo and table, and Super Motion is second. Before its first render, FFrames also compiles each demo, which took 102 to 132 s and is not in these times. The other tools have no compile step.
- In the arm, tuned, FFrames uses the most memory: 6.8 GiB at its peak. Super Motion uses 2.3 GiB, HyperFrames 3.3 GiB and Remotion 3.2 GiB.
- The Super Motion column is unreleased work: 0.2.3 with [this patch](tools/supermotion/next.patch). It ran about four hours after the others, on the same machine. Released 0.2.3, tuned, took 132.46 s, 12.84 s and 6.64 s, and one of its three measured arm renders failed.
- Two scene files changed between those runs. The 3D demos now use 4x antialiasing like the other tools, where they drew four times the pixels before, and the arm keeps its particle data in `computed`. That lets Super Motion run the scene's code on several threads. It also slightly shortens the blur on the sparks in 47 of the 2216 frames. Without `computed`, the arm took 52.17 s with `veryfast`.
- Super Motion's tuned setting came from one sweep pass and turned out slightly slower than its default.

Raw data: [all four tools, with Super Motion 0.2.3](results/demos/c84544c9ddb2-2026-12-31-1524/benchmark/report/report.md), [Super Motion's next version](results/demos/c84544c9ddb2-2026-12-31-1934/benchmark/report/report.md), [`veryfast`](results/demos/c84544c9ddb2-2026-12-31-veryfast/benchmark/report/report.md), [`veryfast` without `computed`](results/demos/c84544c9ddb2-2026-12-31-veryfast-no-computed/benchmark/report/report.md) and [FFrames' compile times](results/demos/c84544c9ddb2-2026-12-31-1524/benchmark/report/compile.md).

### All 22 FFrames demos

We ported 19 more of FFrames' demos to Super Motion. [The code is in demos](demos/README.md#all-22-demos); times for the whole set will follow with the next Super Motion release.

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

Think a tool is set up badly? Open a pull request against its folder in `tools/`.
