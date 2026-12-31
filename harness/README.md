# harness

Scripts for the measuring section of `METHODOLOGY.md`. Python 3.12, standard library only. The real runs happen on Linux (they read `/proc`); `ffmpeg` and `ffprobe` must be on `PATH`. On another system the scripts run for development, but memory is reported as not measured and `run.py` exits with code 2. Do not time, tune or compare on any machine other than the benchmark machine.

## Reproduce on a fresh Ubuntu 24.04 machine

1. Clone the repository and go into it: `git clone <url> && cd supermotion-benchmarks`. Everything it needs is in the clone: scenes, assets, fonts, tool folders with pinned versions.
2. Run one command from the repository root:

   ```
   ./reproduce.sh                 # every tool, every scene, both tracks: hours
   ./reproduce.sh --trial         # a short check: title scene, one measured run, about half an hour
   ./reproduce.sh --tool remotion --scene cards --tracks default
   ./reproduce.sh --dry-run       # only check the machine and print the steps
   ```

3. Open `results/<machine>-<date>/benchmark/report/report.md`. Contact sheets are next to it in `../compare/`.

`reproduce.sh` first checks the machine and tells you what is missing (`sudo apt install python3.12 ffmpeg` covers the usual gaps; `sudo -v` first if a tool's `setup.sh` uses `sudo apt`). A GPU is optional: tools that can use one will, the rest run without. It then runs, in order, every tool's `setup.sh` in place, the setup-cost measurement, the sweep, the measured runs, the picture comparison and the report. Each step's output is also saved under `results/<machine>-<date>/logs/`.

Nothing from another machine is touched: every run writes to a new folder named after the machine and the date. To continue an interrupted run, pass that folder: `./reproduce.sh --results results/<machine>-<date>`. The folder also gets `machine.txt`, `machine.json`, `assets.sha256` and `git-commit.txt`.

## The scripts

| Script | Does |
|---|---|
| `run.py measure` | cold run then 5 measured runs for every tool × scene × track, shuffled from a seed, with `clean.sh` before every run |
| `run.py sweep` | tries every entry of `tools/<tool>/sweep.json` on the sweep scenes and picks the fastest for the tuned runs |
| `run.py setup` | install time from an empty folder, rebuild time after a one-line scene change, disk space, per tool |
| `run.py validate` | ffprobe checks of one rendered file against a scene, for tool authors |
| `run.py info` | machine, versions, tools and scenes as JSON |
| `compare.py` | SSIM and PSNR between every pair of tools at the 10 fixed frames, and a contact sheet per scene |
| `report.py` | Markdown tables and SVG charts from the JSON only |

## Measure

```
python3 harness/run.py measure --seed 42
python3 harness/run.py measure --tracks default,tuned,tuned-any-encoder --scenes title,cards --tools remotion,supermotion
python3 harness/run.py --resume                      # continue the latest session
python3 harness/run.py --resume results/raw/<name>   # continue a given session
python3 harness/run.py measure --dry-run             # write plan.json, run nothing
```

Defaults: seed 42, 5 measured runs, 20 minute limit per render, 5 minute limit per `clean.sh`, tracks `default,tuned`, memory sampled every 50 ms.

Per run the harness does, in order: `clean.sh` (the tool folder is snapshotted before and after, so what it deleted is recorded), `render.sh <scene> <track> <output.mp4>` with the tool folder as working directory and an absolute output path, then `ffprobe -count_packets` and the checks. Every step is recorded even when it fails: a failing `clean.sh` is `clean_failed`, a killed render is `timeout`, a non-zero exit is `failed`, a wrong file is `invalid`, an ffprobe that cannot run is `ffprobe_failed`. Logs are never deleted.

Exit codes: `0` every planned run is ok and memory was measured, `1` at least one run failed or is invalid, `2` the harness could not do its job (no `/proc`, no ffprobe, no `clean.sh`, no sweep result for a tool that has a `sweep.json`, bad arguments).

### Session layout

```
results/<machine>-<date>/benchmark/      (or results/raw/<YYYYmmdd-HHMMSS>-s<seed>/ when run.py is called directly)
  plan.json          machine, versions, hashes of every tool file, scenes, expected output, the shuffled order, sweep winners, resume events
  runs/<job>__<phase>.json   one record per run; phases are cold, run1 .. run5; "final": true once written
  logs/<job>__<phase>.clean.log, .render.log
  outputs/<job>__cold.mp4    kept by default; measured outputs are deleted after validation (--keep-outputs all|none)
  sweep.json, sweep/<tool>.json, sweep/<tool>/runs/*.json   every sweep entry with its runs and the winner
  setup.json, setup/<tool>.json                              setup cost per tool
  compare/                                                   compare.json, compare.md, contact sheets
  report/                                                    report.md, summary.json, SVG charts
  interrupted/       records of runs that were in flight when the harness was stopped; they are re-run on --resume
```

A job id is `<tool>__<scene>__<track>`. Records for a run in progress have `"status": "running"`; `--resume` re-runs those and keeps the old record under `interrupted/`. Resuming refuses a different machine unless `--allow-machine-change` is given, and lists changed tool files in `plan.json`.

### What a record holds

- `render.wall_s`: from `Popen` to the exit of `render.sh`, no polling delay.
- `render.cpu_total_s`: user + system time of the process tree, from `wait4`.
- `render.memory`: `peak_pss_sum_bytes` (main figure, from `/proc/*/smaps_rollup`), `peak_rss_sum_bytes` (plain resident size; shared pages count once per process), sample count, read errors, processes alive at the peak, every process name seen with its lifetime, `compile_observed_s` (rustc and linker processes), and a downsampled series. The `note` says which figure is the main one and why.
- `render.output`: path, size, sha256, whether the file is kept.
- `render.checks`: every ffprobe check with severity `fail` (size, fps, pixel format, frame count, duration, audio presence, file written by this run), `warn` (codec, profile, x264 rc/crf 18, preset medium options, audio format) or `info`. Failed `warn` checks are deviations: the run is still timed and the report lists them.
- `render.metrics`: numbers printed by the tool, see below.
- `render.env_overrides` and `sweep_entry`: the sweep entry used for a tuned run.
- `clean.deleted`: files and bytes `clean.sh` removed, grouped by top-level folder.

## Sweep

`tools/<tool>/sweep.json` is a list of at most 8 `{"name": "...", "env": {...}}` entries. For each entry the harness renders `cards`, `effects` and `footage` twice on the tuned command after `clean.sh`, with the entry's variables added to the environment; the entry with the lowest sum of per-scene medians that produced a valid file every time wins. Every run is written to `sweep/<tool>/runs/`, the summary to `sweep/<tool>.json`. `measure` refuses to start tuned runs for a tool whose `sweep.json` has no up-to-date sweep result (it compares the file's sha256) unless `--ignore-sweep` is given; the winning env is then applied to every `tuned` and `tuned-any-encoder` run of that tool and named in its records.

```
python3 harness/run.py sweep                       # all tools with a sweep.json
python3 harness/run.py sweep --repeats 1 --sweep-scenes cards
```

## Setup cost

```
python3 harness/run.py setup
python3 harness/run.py setup --rebuild-scenes title,cards --rebuild-track tuned
python3 harness/run.py setup --no-isolate-setup-env --keep-setup
```

For every tool with a `setup.sh`: the committed source files of the tool folder (`git ls-files`, tracked and untracked, nothing ignored) are copied to a temporary folder with `assets/` linked in, `setup.sh` runs there with a 60 minute limit, and the size of the copy is measured afterwards and grouped into packages, browsers, toolchains and build output by folder name. Unless `--no-isolate-setup-env` is given, `CARGO_HOME`, `RUSTUP_HOME`, `npm_config_cache`, `PLAYWRIGHT_BROWSERS_PATH`, `PUPPETEER_CACHE_DIR` and similar caches point into the copy so toolchains and browsers are counted. The copy is deleted afterwards unless `--keep-setup` is given. Results go to `setup.json` and `setup/<tool>.json`, with logs in `setup/`. This measures the cost; it does not install anything into the real tool folder, which is what `reproduce.sh` does first by running `setup.sh` in place.

Rebuild time: a warm-up render, a warm render, a change to the scene, a third render, all without `clean.sh`; `rebuild_s` is the third minus the second. The change comes from an optional `touch.sh <scene>` hook in the tool folder. Without the hook the rebuild time is reported as not measured; `--rebuild-change mtime` touches files named after the scene instead.

## Compare

```
python3 harness/compare.py results/<machine>-<date>/benchmark
python3 harness/compare.py --scene-name title --frames-expected 150 --file a=out/a.mp4 --file b=out/b.mp4
```

Frames are `round(k * (frames - 1) / 9)` for k 0 to 9. SSIM and PSNR come from one ffmpeg call per pair (`select`, `setpts`, `ssim`, `psnr`, 10 frames only). Any pair with mean SSIM below 0.95, fewer frames than expected, or a missing output is flagged; `--reasons file.json` adds the published reason to the table. The contact sheet has one column per tool and one row per frame, labelled with the Inter font from `assets/fonts`, with `no output` or `missing frame` where a tool has nothing to show. `compare.json`, `compare.md` and the sheets are written to `<session>/compare/`.

## Report

```
python3 harness/report.py results/<machine>-<date>/benchmark [--note supermotion="compiled from source here; a released binary skips this"]
python3 harness/report.py session1 session2 --out results/report   # several sessions, rows labelled by session
```

Writes `report.md`, `summary.json` and one SVG per scene and track for wall time, memory and CPU time, plus a totals chart per track and one per swept tool. Axes start at zero; bars are medians with min–max whiskers, the translucent bar is the cold run, failures appear as `✗ n/m failed` and in the tables. The totals table shows the sum of medians over complete scenes, the compile time inside it, and the total without compile. The sweep table lists every entry; the encoder table shows, for every output, the codec, profile, rate control and the x264 options read from the file, with the preset those options match. `setup.json` and `compare/compare.json` are included when present.

## Optional hooks for tool folders

None of these is required by `WORKING.md`; the harness uses them when they exist.

- A line `harness-metric: compile_s=12.3` printed by `render.sh` is recorded as the compile time of that run and fills the compile column. Without it the report falls back to the time rustc and linker processes were alive in the tree, marked `(observed)`.
- `touch.sh <scene>` makes a one-line change to the tool's own scene source, for the rebuild measurement.
- `versions.sh` prints the tool's own version strings into `plan.json`.
- `.gitignore` must exclude installed folders (`node_modules/`, `target/`, caches) so `setup` copies only sources.
- `render.sh` and `clean.sh` should be executable; if not, they are run with `bash` and the record says so.

## Tests

```
python3 -m unittest discover -s harness/tests -p 'test_*.py'
```

The tests build a fake tool folder in a temporary directory, a fake `/proc` for the memory sampler, and synthetic session JSON for the report. They produce no timing of any real tool. Tests that need ffmpeg are skipped when it is missing.