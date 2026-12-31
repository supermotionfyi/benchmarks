# HyperFrames 0.10.84

`hyperframes` from npm, pinned to 0.10.84 in `package.json` and `package-lock.json`, installed inside this folder only. Source and docs: github.com/heygen-com/hyperframes, hyperframes.heygen.com. It renders HTML with a pinned `chrome-headless-shell` (158.0.8127.107, downloaded by the tool itself) and encodes with the system FFmpeg.

## Layout

- `compositions/<scene>.html`: the five scenes, each a standalone composition rendered with `render -c`. `index.html` is a one-second still that only gives the project a root composition (the CLI looks for one and prints an error otherwise); it is not a scene.
- `compositions/scene.js`: shared helpers. Every scene computes its frame from the timeline time with the documented seek protocol (`hf-seek` listener, `references/runtimes.md`), so each value is the scene formula evaluated at `round(t * 30)`, not an interpolation.
- `assets/`: copies of the benchmark's fonts, clip, captions and tone, made by `setup.sh` (HyperFrames loads project-relative `assets/...` paths only).

## Scripts

| Script | Does |
|---|---|
| `setup.sh` | Checks Node 22.19+, installs FFmpeg and the headless shell's shared libraries with apt (Ubuntu 24.04), `npm ci`, `hyperframes browser ensure` (the pinned browser), copies `../../assets` into `assets/`. |
| `render.sh <scene> <default\|tuned\|tuned-any-encoder> <out.mp4>` | The three tracks below. The speed settings of the two tuned tracks come from environment variables, listed under "Speed settings and the sweep". |
| `clean.sh` | Deletes what a render leaves behind that was made from a scene or its assets (frame cache, project history, bookkeeping), listed under "Caches" below. Keeps what HyperFrames learned about the machine (GPU check) and its compiled-code cache, plus `node_modules`, the browser and `assets/`. |
| `sweep.json` | Eight named settings for the tuned track, as `{name, env}`, to sweep on the benchmark machine. |
| `rebuild.sh <scene>` | No-op with a message: HyperFrames has no build step. The HTML is bundled at the start of every render; the render summary reports it as the `compile` stage. Changing one line of a scene costs nothing until the next render. |
| `stills.sh <out.mp4> <dir>` | Extracts the ten comparison frames, `round(k * (frames - 1) / 9)`, with FFmpeg. |

## Tracks and where each flag comes from

All three run `node_modules/.bin/hyperframes render -c compositions/<scene>.html -o <out.mp4>` plus:

| Track | Added flags | Source |
|---|---|---|
| default | `--crf 18` | "Render from the command line", hyperframes.heygen.com/guides/rendering, and `npx hyperframes docs rendering`: `npx hyperframes render --output final.mp4`, `--crf` (override encoder CRF). METHODOLOGY.md sets the CRF for both tracks. `-c` is the documented way to render one composition file (package README, `render -c ./my-composition.html -o output.mp4`). Otherwise the defaults: quality tier `looks`, auto workers, browser GPU auto. |
| tuned | `--quality standard --crf 18` plus the speed settings below | `rendering.md` Options: `-q, --quality`, `--crf`, `-w, --workers` (1-24 or auto), `--browser-gpu` / `--no-browser-gpu`, `--experimental-fast-capture`; Tips: "4 workers is usually the sweet spot for most compositions". |
| tuned-any-encoder | as tuned plus `--gpu` | `rendering.md`: `--gpu` (NVENC, VideoToolbox, AMF, VAAPI, QSV). |

## Speed settings and the sweep

Every speed switch of the tuned tracks is an environment variable read by `render.sh`; unset, it takes the default in the first column.

| Variable | Default | Maps to | Notes |
|---|---|---|---|
| `HYPERFRAMES_WORKERS` | `4` | `--workers <n>` | A number, or `auto` for HyperFrames' own sizing, which measures capture speed first (about a second extra per render here) and caps large renders at cores / 2.5 workers. |
| `HYPERFRAMES_BROWSER_GPU` | `auto` | `on`: `--browser-gpu`; `off`: `--no-browser-gpu` | `auto` probes WebGL once and caches the answer; `on` forces the host GPU and fails if Chrome cannot reach it; `off` is SwiftShader. |
| `HYPERFRAMES_FAST_CAPTURE` | `default` | `on`: `--experimental-fast-capture`; `off`: `--experimental-fast-capture=false` | drawElement capture. On by default only on macOS with a hardware-GPU browser; the flag is an explicit opt-in that also tries it elsewhere, and the render falls back to screenshots by itself when it cannot engage. It needs a hardware browser GPU, so it is only meaningful together with `HYPERFRAMES_BROWSER_GPU=on`. |

`sweep.json` holds, for a 12-core, 167 GB machine with an NVIDIA A100 (which has no video encoder, so `--gpu` falls back to libx264 there):

1. `workers-4`: the documented sweet spot.
2. `workers-5`: what `auto` picks for a 150-frame scene (frames / 30).
3. `workers-6`: `auto`'s ceiling on 12 cores (max(6, cores / 8)).
4. `workers-8`: above the ceiling, to show the trend.
5. `workers-auto`: HyperFrames' own choice, calibration included.
6. `workers-6-browser-gpu-on`: host GPU for Chrome; fails loudly if the A100 is not reachable from headless Chrome.
7. `workers-6-browser-gpu-off`: SwiftShader, the fallback `auto` would choose without a GPU.
8. `workers-6-browser-gpu-on-fast-capture`: the explicit opt-in of drawElement capture, on top of the host GPU.

Entries 1 to 5 run with the browser GPU on `auto`, so the machine's probe result applies to all of them equally.

Both tracks write H.264 High, yuv420p, 1920x1080, 30 fps, BT.709 tags, AAC 48 kHz stereo 192 kb/s where the scene has audio; the four silent scenes get no audio stream.

Other choices, with their page:

- `node_modules/.bin/hyperframes` instead of `npx`: "Unattended runs" (`skills/hyperframes-cli/references/unattended.md`): install once, then `node_modules/.bin/hyperframes <command>`. Skips npx's own start-up.
- `HYPERFRAMES_NO_TELEMETRY=1`: "telemetry" in `references/upgrade-info-misc.md` ("Disable globally with HYPERFRAMES_NO_TELEMETRY=1"). Keeps the render off the network.
- `HYPERFRAMES_NO_UPDATE_CHECK=1`: not on a docs page; it is the CLI's own switch (`updateCheckDisabled` in the published bundle) for the npm update check. Also keeps the render off the network.
- Browser GPU: `auto` unless the sweep chooses otherwise (`rendering.md`: "Default for local renders is auto: probe WebGL availability on first launch and fall back to software"). The probe result, `~/.hyperframes/gpu-choice.json`, is what HyperFrames learned about the machine and stays between runs.
- `--video-frame-format`: left at `auto` (JPEG frames for opaque sources).
- `--browser-timeout`, `--protocol-timeout`: defaults were enough.
- Not used: `--docker` (forbidden here), `--resolution`, `--chroma-subsampling 444`, `--hdr`, `--keyframe-interval`, `--max-bitrate`.

## Encoder: what the tool cannot do

HyperFrames has no flag or documented variable for the x264 preset. Its quality tiers map to fixed presets (`ENCODER_PRESETS` in the published engine: draft = ultrafast CRF 28, standard = faster CRF 18, high = fast CRF 15; `looks` = standard at CRF 16), and `--crf` changes only the CRF. So neither track can be "CRF 18, preset medium":

- default: libx264, preset `faster`, CRF 18 (the `looks` tier with `--crf 18`).
- tuned: libx264, preset `faster`, CRF 18 (confirmed from the x264 options SEI in the output: `crf=18.0`, `ref=2 me=hex subme=4`), so the two tracks differ only in the speed settings.
- tuned-any-encoder: the first GPU encoder that works on the machine (NVENC with `-cq 18` on NVIDIA Linux, VideoToolbox with a bitrate from the tier on macOS); with no GPU encoder it prints a warning and falls back to the tuned track's libx264 settings.

Capture is JPEG quality 100 for every tier except draft (80).

## What I tried that was slower, or not allowed

- `--workers auto` (the default) measures capture speed before capturing ("Measuring capture speed" in `setup`), about a second per render here; an explicit count skips it. On this 16-core machine 3 to 6 workers were fastest for the 150-frame scenes and 8 or more were slower; `sweep.json` covers 4 to 8 and `auto` for the benchmark machine. `npx hyperframes benchmark .` (`references/upgrade-info-misc.md`) is the tool's own preset matrix, less flexible than the sweep.
- `--workers 1` takes a different path (drawElement capture with streaming encode) and was slower here. `--workers 2` stalled once on the title scene.
- `--no-browser-gpu` (SwiftShader) was several times slower on the effects scene.
- `--quality draft` is faster but changes the encoder (ultrafast, CRF 28) and capture JPEG quality, so it is not a tuned track under the methodology.
- `HF_VIDEO_LAYER_PASSTHROUGH=true` ("Skip frame extraction for a full-screen video", guides/performance) only qualifies when the composition has exactly one video, so it does not apply to the footage scene, which has the full-frame clip and the picture-in-picture.
- GSAP keyframes per frame instead of the `hf-seek` listener: not tried to the end; the cards scene alone would need tens of thousands of tweens and text changes that GSAP cannot drive without callbacks, which a render seek suppresses.
- `--video-frame-format png` for the footage scene: not tried; it would slow extraction for a gain the SSIM check cannot see (see below).

## Caches and disk space

Folders that count:

| Folder | What | Size here (macOS arm64) |
|---|---|---|
| `tools/hyperframes/node_modules` | the CLI and its 77 dependencies | 115 MB |
| `~/.cache/hyperframes/chrome/chrome-headless-shell/<platform>-158.0.8127.107/` | the pinned browser, downloaded by `hyperframes browser ensure` | 205 MB |
| `tools/hyperframes/assets/` | copies of the benchmark assets (clip 26.7 MB, tone 11.5 MB, fonts 1.2 MB) | 38 MB |
| `<tmpdir>/hyperframes-extract-cache-<uid>` | frames FFmpeg extracts from `<video>` sources before capture; kept between runs, 2 GB cap | 101 MB after footage |
| `~/.cache/hyperframes/node-compile-cache` | V8 bytecode cache of the CLI, kept between runs | up to 21 MB |
| `~/.cache/hyperframes/history/<id>/` | project history: a copy of every project file HyperFrames sees change, including the copied assets | 40 MB after setup |
| `~/.hyperframes/` | config, GPU probe result, lock state | KBs |
| `~/.cache/hyperframes/fonts` | Google Fonts cache; these scenes use local `@font-face` files, so it stays empty | 0 |
| `tools/hyperframes/out`, `renders/`, `.hyperframes/` | outputs and the render bookkeeping | the outputs |

Build output is only the MP4s. No toolchain is installed beyond Node, FFmpeg and the browser.

`clean.sh` deletes only what was made from a scene or its assets: the extracted-frame cache in the temp folder, this project's history folder (HyperFrames copies every project file it sees change there, the copied assets included), and `out/`, `renders/`, `.hyperframes/` in this folder. It keeps the GPU probe result (`~/.hyperframes/gpu-choice.json`), the V8 compile cache, `~/.cache/hyperframes/{warm,locks}`, `node_modules`, the browser and `assets/`.

## Picture notes, checked on stills at the ten comparison frames

The frames are 0, 17, 33, 50, 66, 83, 99, 116, 132, 149 (150 frames), 0, 33, 66, 100, 133, 166, 200, 233, 266, 299 (300) and 0, 200, 400, 600, 800, 999, 1199, 1399, 1599, 1799 (1800). Measured on the tuned outputs: title bar x 660 to 1260 and y 800 to 807 at frame 149, rotated square bounding boxes within a pixel of the formula at frames 66 and 149; cards: card 0's fill, dot colour (176, 139, 216 against a formula value of 179, 140, 205 after JPEG and H.264) and number at frame 99; effects: glass border on x 410 to 411 and y 310 to 311, "E" bottom row 619; footage: picture-in-picture border box exactly (1392, 762) to (1871, 1031), lower-third edge at x 64 from frame 39 and its text one pixel above baselines 946 and 990, no lower third at frame 0, and the picture-in-picture content matches clip frames 160 and 26 at timeline frames 100 and 266 (PSNR 32 to 34 dB, against 16 dB for a neighbouring frame); long: clock bottom row 91, caption bottom row 919 at frame 0, caption centred at 960, progress 854 px at frame 800 and 1920 px at frame 1799, clock text 00:26, 00:39.

- Text: Inter from `assets/fonts` through `@font-face` (weights 400, 600, 700), kerning on, letter spacing 0. Baselines are placed with the font's ascent measured in the browser, so a capital letter's bottom row is one pixel above the named baseline (title 660, effects 620, long 920, cards 84 inside the card). Centring and right alignment use the advance width (`text-align`).
- Cards: one element per card with CSS `opacity`, so shadow, fill and children fade as one group; the 1 px border is an inset box-shadow; the track fill is a child clipped by the track's rounded box.
- Effects: CSS `filter: blur(120px)` for standard deviation 60 px, `backdrop-filter: blur(48px)` for 24 px (CSS blur radius is twice the deviation), `mix-blend-mode: screen`, and the text gradient as a 2200 px repeating background clipped to the text.
- Footage: two `<video>` elements for the picture-in-picture (clip frames 60 to 299, then 0 to 23 with `data-media-start`), which is how the wrap is expressed in HyperFrames' media model. The main picture is extracted from the clip as JPEG, captured and re-encoded: against the source frame the flat areas were within 2 of 255 per channel (BT.709 decoded correctly) and a 1920x700 region of frame 0 measured 38.7 dB PSNR.
- Long: captions come from `assets/captions.json`, fetched before the first frame and registered with `window.__hf.buildReady` (`references/runtimes.md`) so no frame is captured without them. The audio track is the tone at full level: peak and RMS matched the source within 0.05 dB.

## Notes for the harness

- Run `render.sh` in the foreground. A HyperFrames render stops when the process that started it exits, so a render left behind by an exiting shell is cancelled.
- Every render prints a trailing line advertising the HyperFrames desktop app; it is text, not an error.
- The summary's second line gives the capture path, the browser GPU mode and the stage times (compile, extract, audio, probe, setup, capture, encode, assemble). `extract` reads 0.0s when the frame cache is warm; `clean.sh` empties that cache, so every measured footage render extracts there. `encode (during capture)` means the encoder overlapped the capture and is not extra wall time.
- A sweep entry with `HYPERFRAMES_BROWSER_GPU=on` fails by design if headless Chrome cannot reach the GPU; that entry then simply drops out of the sweep.
- Lint is clean: `node_modules/.bin/hyperframes lint compositions/<scene>.html` reports 0 errors, 0 warnings for all five.
