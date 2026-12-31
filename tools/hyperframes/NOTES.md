# HyperFrames 0.10.84

`hyperframes` from npm, pinned to 0.10.84 in `package.json` and `package-lock.json`, installed inside this folder only. Source and docs: github.com/heygen-com/hyperframes, hyperframes.heygen.com. It renders HTML with a pinned `chrome-headless-shell` (158.0.8127.107, downloaded by the tool itself) and encodes with the system FFmpeg.

Speed is measured only by the coordinator on the benchmark machine. Nothing in this file is a timing; every speed setting is either taken from HyperFrames' documentation or left to the sweep.

## Layout

- `compositions/<scene>.html`: the five scenes, each a standalone composition rendered with `render -c`. `index.html` is a one-second still that only gives the project a root composition (the CLI looks for one and prints an error otherwise); it is not a scene.
- `compositions/scene.js`: shared helpers. Every scene computes its frame from the timeline time with the documented seek protocol (`hf-seek` listener, `references/runtimes.md`), so each value is the scene formula evaluated at `round(t * 30)`, not an interpolation.
- `assets/`: copies of the repository's fonts, clip, captions and tone, made by `setup.sh` from `../../assets`. HyperFrames loads project-relative `assets/...` paths only, and its lint rejects paths that climb out of the project folder, so the files are copied, not referenced in place.

## Reproducing from a clone

On a fresh Ubuntu 24.04:

1. Node.js 22.19 or newer must be on the PATH. Ubuntu's own `nodejs` package is 18, so install Node 22 first (nodejs.org binary, NodeSource, or nvm). `setup.sh` checks the version and stops with a message; it does not install Node, because the benchmark rules forbid global installs.
2. `setup.sh` checks each system package on its own with `dpkg-query` and installs only the ones missing: ffmpeg, unzip, ca-certificates, fontconfig and the shared libraries the headless shell needs (libnss3, libnspr4, libatk1.0-0t64, libatk-bridge2.0-0t64, libcups2t64, libdrm2, libxkbcommon0, libatspi2.0-0t64, libxcomposite1, libxdamage1, libxfixes3, libxrandr2, libgbm1, libpango-1.0-0, libcairo2, libasound2t64). The first version installed them only when ffmpeg was absent; the benchmark machine had ffmpeg without the browser's libraries, so every render failed until the check was made per package (commit "fix: install the browser's libraries even when ffmpeg is present").
3. `npm ci` installs exactly the versions in `package-lock.json` (hyperframes 0.10.84 and its 77 dependencies).
4. `hyperframes browser ensure` downloads the browser build this release pins, 158.0.8127.107, into `~/.cache/hyperframes/chrome/` (linux64 on x86_64; the linux-arm64 build also exists).
5. The fonts, clip, captions and tone are copied from the repository's `assets/` into this folder's `assets/`, which is gitignored so nothing is stored twice.

Nothing else is downloaded and nothing depends on the machine that wrote the scenes. FFmpeg is whatever Ubuntu 24.04's apt ships (6.1.1); it is a system package and not pinned.

## Scripts

| Script | Does |
|---|---|
| `setup.sh` | The steps above. |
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

Both tracks write H.264 High, yuv420p, 1920x1080, 30 fps, BT.709 tags, AAC 48 kHz stereo 192 kb/s where the scene has audio; the four silent scenes get no audio stream.

Other choices, with their page:

- `node_modules/.bin/hyperframes` instead of `npx`: "Unattended runs" (`skills/hyperframes-cli/references/unattended.md`): install once, then `node_modules/.bin/hyperframes <command>`. Skips npx's own start-up.
- `HYPERFRAMES_NO_TELEMETRY=1`: "telemetry" in `references/upgrade-info-misc.md` ("Disable globally with HYPERFRAMES_NO_TELEMETRY=1"). Keeps the render off the network.
- `HYPERFRAMES_NO_UPDATE_CHECK=1`: not on a docs page; it is the CLI's own switch (`updateCheckDisabled` in the published bundle) for the npm update check. Also keeps the render off the network.
- Browser GPU: `auto` unless the sweep chooses otherwise (`rendering.md`: "Default for local renders is auto: probe WebGL availability on first launch and fall back to software"). The probe result, `~/.hyperframes/gpu-choice.json`, is what HyperFrames learned about the machine and stays between runs.
- `--video-frame-format`: left at `auto` (JPEG frames for opaque sources).
- `--browser-timeout`, `--protocol-timeout`: defaults were enough.
- Not used: `--docker` (forbidden here), `--resolution`, `--chroma-subsampling 444`, `--hdr`, `--keyframe-interval`, `--max-bitrate`.

## Speed settings and the sweep

Every speed switch of the tuned tracks is an environment variable read by `render.sh`; unset, it takes the default in the first column.

| Variable | Default | Maps to | Notes |
|---|---|---|---|
| `HYPERFRAMES_WORKERS` | `4` | `--workers <n>` | A number, or `auto` for HyperFrames' own sizing, which first measures capture speed ("Measuring capture speed" in the output), takes frames / 30 workers for short renders, never more than max(6, cores / 8), and caps long renders at cores / 2.5 workers. |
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

## Settings left out, and why

- `--quality draft` changes the encoder (libx264 ultrafast, CRF 28) and capture JPEG quality (80 instead of 100), so it is not a tuned track under the methodology.
- `--quality high` / `delivery` change the encoder preset too (fast, CRF 15).
- `HF_VIDEO_LAYER_PASSTHROUGH=true` ("Skip frame extraction for a full-screen video", guides/performance) only qualifies when the composition has exactly one video, so it does not apply to the footage scene, which has the full-frame clip and the picture-in-picture.
- `--video-frame-format png` would change how the footage frames are made (lossless extraction instead of JPEG); it is a fidelity switch, not a speed setting, so it stays at the documented default.
- `--low-memory-mode` pins one worker and screenshot capture; it exists for machines with 8 GB or less.
- GSAP keyframes per frame instead of the `hf-seek` listener: not tried to the end; the cards scene alone would need tens of thousands of tweens and text changes that GSAP cannot drive without callbacks, which a render seek suppresses.
- `npx hyperframes benchmark .` (`references/upgrade-info-misc.md`) is the tool's own preset matrix (2 and 4 workers, draft, standard, high, 60 fps); `sweep.json` covers the settings that matter for these scenes.

## Encoder: what the tool cannot do

HyperFrames has no flag or documented variable for the x264 preset. Its quality tiers map to fixed presets (`ENCODER_PRESETS` in the published engine: draft = ultrafast CRF 28, standard = faster CRF 18, high = fast CRF 15; `looks` = standard at CRF 16), and `--crf` changes only the CRF. So neither track can be "CRF 18, preset medium":

- default: libx264, preset `faster`, CRF 18 (the `looks` tier with `--crf 18`).
- tuned: libx264, preset `faster`, CRF 18 (confirmed from the x264 options SEI in the output: `crf=18.0`, `ref=2 me=hex subme=4`), so the two tracks differ only in the speed settings.
- tuned-any-encoder: the first GPU encoder that works on the machine (NVENC with `-cq 18` on NVIDIA Linux, VideoToolbox with a bitrate from the tier on macOS); with no GPU encoder it prints a warning and falls back to the tuned track's libx264 settings. The A100 has no NVENC, so on the benchmark machine this track equals the tuned track.

Capture is JPEG quality 100 for every tier except draft (80).

## Caches and disk space

Folders that count. Sizes are from a macOS arm64 install and are only an order of magnitude; the benchmark machine's numbers are the ones to publish.

| Folder | What | About |
|---|---|---|
| `tools/hyperframes/node_modules` | the CLI and its 77 dependencies | 115 MB |
| `~/.cache/hyperframes/chrome/chrome-headless-shell/<platform>-158.0.8127.107/` | the pinned browser, downloaded by `hyperframes browser ensure` | 205 MB |
| `tools/hyperframes/assets/` | copies of the repository assets (clip 26.7 MB, tone 11.5 MB, fonts 1.2 MB) | 38 MB |
| `<tmpdir>/hyperframes-extract-cache-<uid>` | frames FFmpeg extracts from `<video>` sources before capture; kept between runs, 2 GB cap | 101 MB after footage |
| `~/.cache/hyperframes/node-compile-cache` | V8 bytecode cache of the CLI, kept between runs | up to 21 MB |
| `~/.cache/hyperframes/history/<id>/` | project history: a copy of every project file HyperFrames sees change, including the copied assets | 40 MB after setup |
| `~/.hyperframes/` | config, GPU probe result, lock state | KBs |
| `~/.cache/hyperframes/fonts` | Google Fonts cache; these scenes use local `@font-face` files, so it stays empty | 0 |
| `tools/hyperframes/out`, `renders/`, `.hyperframes/` | outputs and the render bookkeeping | the outputs |

Build output is only the MP4s. The toolchain is Node (not installed by `setup.sh`), FFmpeg from apt and the browser.

`clean.sh` deletes only what was made from a scene or its assets: the extracted-frame cache in the temp folder, this project's history folder under `~/.cache/hyperframes/history`, and `out/`, `renders/`, `.hyperframes/` in this folder. It keeps the GPU probe result (`~/.hyperframes/gpu-choice.json`), the V8 compile cache, `~/.cache/hyperframes/{warm,locks}`, `node_modules`, the browser and `assets/`.

## Picture notes, checked on stills at the ten comparison frames

The frames are 0, 17, 33, 50, 66, 83, 99, 116, 132, 149 (150 frames), 0, 33, 66, 100, 133, 166, 200, 233, 266, 299 (300) and 0, 200, 400, 600, 800, 999, 1199, 1399, 1599, 1799 (1800). Measured on rendered outputs: title bar x 660 to 1260 and y 800 to 807 at frame 149, rotated square bounding boxes within a pixel of the formula at frames 66 and 149, "H" bottom row 659 at frame 149 and 663 with the 3.65 px shift at frame 17; cards: card 0's fill, dot colour (176, 139, 216 against a formula value of 179, 140, 205 after JPEG and H.264) and number at frame 99; effects: glass border on x 410 to 411 and y 310 to 311, "E" bottom row 619; footage: picture-in-picture border box exactly (1392, 762) to (1871, 1031), lower-third edge at x 64 from frame 39 and its text one pixel above baselines 946 and 990, no lower third at frame 0, and the picture-in-picture content matches clip frames 160 and 26 at timeline frames 100 and 266 (PSNR 32 to 34 dB, against 16 dB for a neighbouring frame); long: clock bottom row 91, caption bottom row 919 at frame 0, caption centred at 960, progress 854 px at frame 800 and 1920 px at frame 1799, clock text 00:26, 00:39.

- Text: Inter from `assets/fonts` through `@font-face` (weights 400, 600, 700), kerning on, letter spacing 0. Baselines are placed with the font's ascent measured in the browser, so a capital letter's bottom row is one pixel above the named baseline (title 660, effects 620, long 920, cards 84 inside the card). Centring and right alignment use the advance width (`text-align`).
- Cards: one element per card with CSS `opacity`, so shadow, fill and children fade as one group; the 1 px border is an inset box-shadow; the track fill is a child clipped by the track's rounded box.
- Effects: CSS `filter: blur(60px)` for standard deviation 60 px, `backdrop-filter: blur(24px)` for 24 px (the length given to the CSS `blur()` filter is the standard deviation; only box-shadow halves it), `mix-blend-mode: screen`, and the text gradient as a 2200 px repeating background clipped to the text.
- Footage: two `<video>` elements for the picture-in-picture (clip frames 60 to 299, then 0 to 23 with `data-media-start`), which is how the wrap is expressed in HyperFrames' media model. The main picture is extracted from the clip as JPEG, captured and re-encoded: against the source frame the flat areas were within 2 of 255 per channel (BT.709 decoded correctly) and a 1920x700 region of frame 0 measured 38.7 dB PSNR.
- Long: captions come from `assets/captions.json`, fetched before the first frame and registered with `window.__hf.buildReady` (`references/runtimes.md`) so no frame is captured without them. The audio track is the tone at full level: peak and RMS matched the source within 0.05 dB.
- The two capture paths (screenshot and drawElement) produced the same picture for the title scene (58.8 dB), so the sweep may switch between them freely.

## Notes for the harness

- Run `render.sh` in the foreground. A HyperFrames render stops when the process that started it exits, so a render left behind by an exiting shell is cancelled.
- Every render prints a trailing line advertising the HyperFrames desktop app; it is text, not an error.
- The summary's second line gives the capture path, the browser GPU mode and the stage times (compile, extract, audio, probe, setup, capture, encode, assemble). `extract` reads 0.0s when the frame cache is warm; `clean.sh` empties that cache, so every measured footage render extracts there. `encode (during capture)` means the encoder overlapped the capture and is not extra wall time.
- A sweep entry with `HYPERFRAMES_BROWSER_GPU=on` fails by design if headless Chrome cannot reach the GPU; that entry then simply drops out of the sweep.
- Lint is clean: `node_modules/.bin/hyperframes lint compositions/<scene>.html` reports 0 errors, 0 warnings for all five.
