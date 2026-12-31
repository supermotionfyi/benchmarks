# Video-from-code benchmarks

Render speed, memory and output checks for four tools that turn code into video: [Super Motion](https://github.com/SuperNSH/supermotion), [Remotion](https://www.remotion.dev), [HyperFrames](https://github.com/heygen-com/hyperframes) and [FFrames](https://github.com/dmtrKovalenko/fframes).

This repository is run by the Super Motion project, so read it with that in mind. The rules in [METHODOLOGY.md](METHODOLOGY.md) were committed before any result. Raw logs are kept, and scenes where Super Motion loses stay in.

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

Median of 3 installs from an empty folder and empty caches, downloads included. The disk figure includes about 40 MB of this benchmark's own assets for most tools.

| Tool | Install, first compile included (s) | Extra compile time after changing one line (s) | Disk after install (GB) |
|---|---:|---:|---:|
| Super Motion | 9.7 | no compile step | 0.71 |
| FFrames | 99.7 | 0.86 | 3.38 |
| HyperFrames | 12.2 | no compile step | 0.49 |
| Remotion | 12.1 | no compile step | 0.62 |

An FFrames video is a Rust program, so it needs a Rust toolchain and a compile before the first render. The others are installed ready-made and read the scene files. Super Motion's figure includes its own copy of ffmpeg; FFrames links ffmpeg in, Remotion brings its own, and HyperFrames uses the system's.

### Raw data

- [Full report](results/c84544c9ddb2-2026-12-31-1002/benchmark/report/report.md): every scene, chart, sweep, encoder setting and run order.
- [Picture comparison](results/c84544c9ddb2-2026-12-31-1002/benchmark/compare/compare.md): the same 10 frames from each tool, side by side. Every pair is above 0.95 SSIM.
- [Setup cost, 3 passes](results/setup-cost/). These replace the setup table in the full report; [METHODOLOGY.md](METHODOLOGY.md#changes) says why.

The rendered videos are not in the repository because of their size. Their SHA-256 sums are in the run files.

## Run it yourself

On Ubuntu 24.04 with Node.js 22.19 or newer, ffmpeg and an NVIDIA GPU:

```sh
git clone https://github.com/supermotionfyi/benchmarks
cd benchmarks
bash reproduce.sh
```

It installs all four tools, runs everything one render at a time and writes a report to `results/`. On the machine above it took about two and a half hours. Super Motion is downloaded from its `latest` build, which changes over time; the script warns if it is no longer the build measured here (`dcedc414`).

Think a tool is set up badly? Open a pull request against its folder in `tools/`.
