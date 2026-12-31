# Remotion (pinned 4.0.553)

Everything below comes from the official documentation on remotion.dev (each
flag names its page). Renders on the development machine were used only to
check the picture against the scene files; nothing was timed there. Every
speed setting is therefore a documented one, and the worker count and the
on/off switches are decided by the sweep on the benchmark machine
(`sweep.json`), which the defaults in `render.sh` fall back to.

## Layout

- `package.json` + `package-lock.json`: `remotion`, `@remotion/cli`,
  `@remotion/media`, `@remotion/fonts` (all 4.0.553), React 19.3.1, TypeScript
  5.9.3. `@remotion/bundler` and `@remotion/renderer` come with the CLI.
- `src/Root.tsx`: the five compositions `title`, `cards`, `effects`, `footage`,
  `long`, 1920x1080 at 30 fps with the frame count from the scene file.
- `src/common.tsx`: `clamp`, `ease`, colour mixing on sRGB channels, and a text
  block placed by its baseline. Inter 4.0 has ascent 1984 and descent 494 on a
  2048 em, so a line box of exactly that height puts the baseline where the
  scene wants it; `text-align` centres and right-aligns by advance width.
  Kerning on, no ligatures, default figures.
- `src/fonts.ts`: the three Inter weights from `public/fonts` through
  `loadFont()` of `@remotion/fonts` (/docs/fonts), which holds the render until
  the faces are loaded.
- `public/` and `src/captions.json` are copies of the repository's `assets/`
  made by `setup.sh`: `staticFile()` only serves `public/`, and the captions
  are imported at bundle time so no tab has to fetch them.
- No `remotion.config.ts`: both tracks pass everything on the command line.

## Commands

- `setup.sh` (Ubuntu 24.04, from nothing): Node.js 18 or later from apt if it
  is missing or older; the shared libraries Chrome Headless Shell needs
  (/docs/miscellaneous/linux-dependencies, plus `libegl1` which Chrome loads
  for `--gl=angle-egl`), every package checked on its own with only the
  missing ones installed; `npm ci`; the asset copy;
  `npx remotion browser ensure` (/docs/miscellaneous/chrome-headless-shell) so
  the browser download is not part of the first render; and `gpu-check.sh`.
  Nothing is installed globally and no file outside the repository is used.
- `render.sh <scene> <default|tuned|tuned-any-encoder> <output.mp4>`
- `clean.sh` deletes what is made from the scene and kept between runs:
  `node_modules/.cache` (the webpack/Rspack cache of compiled scene modules),
  `build/` (the bundle `rebuild.sh` writes), `out/`, and temporary directories
  that only a crashed render leaves behind. Packages and the browser stay, and
  so does `node_modules/.remotion/gl-backend`, the one-line result of
  `gpu-check.sh`.
- `gpu-check.sh`: on Linux with an NVIDIA GPU runs `npx remotion gpu --gl=angle-egl`
  (/docs/cli/gpu) once and writes the GL backend for the tuned tracks to
  `node_modules/.remotion/gl-backend`: angle-egl if the GL renderer line names
  the GPU, null (software) if it shows SwiftShader or llvmpipe. `render.sh`
  repeats it only if the answer is missing; `REMOTION_GL` bypasses it.
- `rebuild.sh`: nothing is compiled. Every render bundles `src/` first and that
  bundling is inside the wall time of `render.sh`; `rebuild.sh` runs the
  documented `npx remotion bundle` on its own so the cost of a one-line change
  can be timed. It uses the default webpack and the cache as the previous run
  left it.
- `sweep.json`: the tuned settings to try on the benchmark machine, each one an
  environment variable for `render.sh` (see below).

### default

```
npx remotion render src/index.ts <scene> <output.mp4> --codec=h264
```

The documented command (/docs/cli/render) with only the codec and output path
set; the size is fixed in `src/Root.tsx`. Everything else is the Remotion
default: webpack with its bundle cache, H.264 with software x264 at CRF 18 and
preset medium (/docs/encoding), yuv420p, AAC, concurrency of half the CPU
threads capped at 8 (/docs/renderer/render-media), no GL backend (Chrome renders
in software), and frames shared with FFmpeg as bitmaps
(/docs/shared-memory-capture), which Ubuntu 24.04 qualifies for.

### tuned

```
npx remotion render src/index.ts <scene> <output.mp4> --codec=h264 \
  --concurrency=100% --gl=angle-egl --rspack
```

Encoder settings are untouched: still software x264, CRF 18, preset medium.
Every speed setting is an environment variable, so the sweep can try others;
without them `render.sh` uses:

- `--gl`, overridden by `REMOTION_GL`: /docs/gl-options ("On a cloud instance
  with a GPU, angle-egl is recommended") and /docs/gpu (what the GPU
  accelerates: box-shadow, gradients, `filter: blur()`, transforms, video
  decode; "By default in many cases, the GPU is disabled in headless mode"). On
  a Linux machine with an NVIDIA GPU the tuned tracks run `npx remotion gpu
  --gl=angle-egl` once and keep the answer (/docs/cli/gpu): angle-egl if the GL
  renderer line names the GPU, software if it shows SwiftShader or llvmpipe.
  The default browser is kept, so frames still go to FFmpeg as bitmaps.
  `REMOTION_GL=null` forces software rendering, any other documented backend
  can be named.
- `--concurrency`, overridden by `REMOTION_CONCURRENCY`: /docs/cli/render,
  /docs/terminology/concurrency and /docs/config (`setConcurrency`: "Try to set
  your concurrency to os.cpus().length to all the threads available on your
  CPU"; also the warning that too high a concurrency overloads the machine, so
  the sweep decides). For footage, every tab decodes its own copy of the clip
  in two WebCodecs decoders with several decoder threads each, so the tab
  count matters there more than elsewhere; `sweep.json` offers 4, 6 and 8 next
  to all 12 threads.
- `--rspack`, overridden by `REMOTION_BUNDLER=webpack`: /docs/cli/render ("Uses
  Rspack instead of Webpack as the bundler for the Studio or bundle") and
  /docs/config (`setRspack`). Bundling happens in every render and is part of
  its start-up cost.
- `REMOTION_CHROME_MODE=chrome-for-testing`: /docs/miscellaneous/chrome-headless-shell,
  "Use chrome-for-testing to take advantage of GPU drivers on Linux"; it takes
  regular screenshots instead of shared-memory capture, needs more libraries,
  and is downloaded on first use. Not the default; the sweep decides.
- `REMOTION_SHARED_MEMORY_CAPTURE=0` (`--disable-shared-memory-capture`,
  /docs/shared-memory-capture) and `REMOTION_JPEG_QUALITY` (/docs/quality):
  only for the sweep. Both screenshot paths, this one and Chrome for Testing,
  also get `--color-space=bt709`, because FFmpeg writes full-range screenshots
  as yuvj420p otherwise and the benchmark wants yuv420p. With shared memory
  active the JPEG quality has no effect, so the JPEG-versus-PNG choice
  (/docs/cli/render: "Default: jpeg. JPEG is faster, but does not support
  transparency"; /docs/quality: PNG is slower) does not arise by default.

### tuned-any-encoder

tuned plus `--hardware-acceleration=if-possible --video-bitrate=8M`
(/docs/hardware-acceleration): NVENC on Linux with an NVIDIA GPU, VideoToolbox
on macOS, still H.264 in yuv420p. CRF cannot be combined with a hardware
encoder, and the documentation recommends `--video-bitrate=8M` for a Full HD
file of similar size. Without a hardware encoder (an A100 has none) Remotion
falls back to software x264 at that bitrate, which gains nothing, so
`REMOTION_ANY_ENCODER=<x264 preset>` replaces the hardware flags with
`--x264-preset`: `ultrafast` is the fastest software encoder Remotion offers
(it writes a Constrained Baseline file), `superfast` and `veryfast` keep the
High profile.

## How the scenes are drawn

- Shadows, gradients, blend modes, blurs and opacity groups are plain CSS, which
  has the meanings the scene files require: CSS blur radius, `linear-gradient`
  angles, `mix-blend-mode: screen`, `backdrop-filter`, `background-clip: text`
  for the moving gradient behind "Effects". Chrome's own Gaussian blur runs at
  full quality; nothing is lowered.
- Each card is one element with `opacity`, so its shadow, fill and children fade
  together. The 1 px inner border is an inset box-shadow; the track fill is
  clipped by the rounded track.
- footage: `<Video>` from `@remotion/media` (/docs/media/video,
  /docs/video-vs-offthreadvideo) decodes the exact frame with WebCodecs and
  draws it into a canvas; the documentation lists its render speed as
  "Fastest" of the three video tags (`<OffthreadVideo>` "Fast", `<Html5Video>`
  "Medium" and not frame-perfect). The picture in picture is two clips
  (`trimBefore={60}` for frames 0-239, the clip start for 240-299) in a
  rounded, clipped box with a 4 px white border drawn over the video. All are
  `muted`, so Remotion never touches the clip for audio. Chrome decodes the
  BT.709 limited-range clip correctly: the full frame differs from an ffmpeg
  BT.709 decode by under one level per channel on average.
- long: `<Audio>` from `@remotion/media` for `tone.wav`.
- Checked by pixel on all ten comparison frames of every scene
  (`round(k * (frames - 1) / 9)`): background and gradient corners, the
  square's centre and extent, text baselines (bottom of the glyph row at the
  baseline, cap top at baseline minus cap height), the bar widths, card
  interiors, dot colours, border and track fills, the glass border, the
  "Effects" gradient colour at a given x for every frame, the lower third's
  left edge, which clip frame is in the full frame and in the picture in
  picture, bar tops and colours, the progress line, the clock and the active
  caption. Every output was also checked with ffprobe: H.264 High, yuv420p,
  1920x1080, 30 fps, the frame count, AAC for `long`.

## What Remotion cannot do

- Set the H.264 profile explicitly: there is no flag. x264 produces High for
  8-bit yuv420p at preset medium, which ffprobe confirms on the output.
- Choose the RGB-to-YUV matrix that the default pipeline uses: FFmpeg's swscale
  converts the bitmaps with its default (BT.601) and the file is left untagged
  (`color_space=unknown`). `--color-space=bt709` tags and converts to BT.709
  through zscale; it is not a speed setting, so the bitmap path keeps the
  default (only the screenshot paths use it, see above).
- Write yuv420p from JPEG screenshots without setting a colour space: FFmpeg
  tags them yuvj420p.
- Set the encoder thread count, or share one video decoder between tabs: every
  tab decodes its own copy of a `<Video>`.
- Turn Chrome's Gaussian blur quality down (not wanted either).
- Avoid the angle memory leak the documentation warns about for long renders,
  except by splitting a render into frame ranges and joining them outside
  Remotion, which the tuned track does not do. If the `long` scene fails on the
  GPU path, `REMOTION_GL=null ./render.sh long tuned ...` is the fallback.
- Skip bundling: there is no persistent compile step, every render bundles
  first.

## Documented options not in the defaults

- `<OffthreadVideo>` (/docs/offthreadvideo): extracts frames outside the
  browser with FFmpeg into BMPs and keeps a frame cache "half of the system
  memory" in size; the documentation ranks it below `<Video>`.
- `--offthreadvideo-cache-size-in-bytes`, `--offthreadvideo-video-threads`,
  `--media-cache-size-in-bytes`: only matter for `<OffthreadVideo>` or for
  caches that the footage clip (27 MB) never fills.
- `--image-format=png`: slower than JPEG per /docs/quality, and no effect while
  shared-memory capture is active.
- `--disallow-parallel-encoding`: a slower path per /docs/parallel-encoding.
- `--chromium-flags`, `--chromium-features` (/docs/chromium-flags): Remotion's
  default Chrome flags are left as they are; the documentation warns they can
  change between patch versions.
- `--x264-preset`, `--crf`, `--scale`: not changed in the tuned track, by its
  rules or because they alter the file.

## Disk space

`setup.sh` prints `du -sh` for the folders; the ones that count are:

- `tools/remotion/node_modules`: the npm packages with exact versions from the
  lockfile, including Remotion's own ffmpeg, ffprobe and libraries in
  `node_modules/@remotion/compositor-linux-x64-gnu`, Rspack, webpack, esbuild,
  mediabunny and TypeScript. No other toolchain: Node.js and npm come from the
  system or Ubuntu's apt, and ffmpeg is not needed on the system.
- `tools/remotion/node_modules/.remotion/chrome-headless-shell/<version>/linux64/`:
  the browser that `npx remotion browser ensure` downloads (Chrome Headless
  Shell 159.0.8154.112), roughly half a GB unpacked. Stays after `clean.sh`.
  The `REMOTION_CHROME_MODE=chrome-for-testing` sweep entry downloads a second
  browser under `node_modules/.remotion/chrome-for-testing/`, which stays too.
- `tools/remotion/node_modules/.cache/webpack`: the bundler cache that every
  render writes. Deleted by `clean.sh`.
- `tools/remotion/public/`: copy of `assets/`, 38 MB. Stays.
- `tools/remotion/build/`: output of `rebuild.sh`, the bundle plus a copy of
  `public/`. Deleted by `clean.sh`.
- `tools/remotion/out/`: where a render without an explicit path lands. Deleted
  by `clean.sh`.
- System temp dir during a render: the bundle (with `public/` symlinked), the
  pre-encoded video, shared-memory pools and the browser profile; a finished
  render removes them, `clean.sh` sweeps what a crash leaves.
- Outside the folder: npm's download cache (`~/.npm/_cacache`), filled by
  `npm ci`.