# FFrames: benchmark notes

Tool: [fframes](https://github.com/dmtrKovalenko/fframes) `1.5.1-rc.54` from crates.io, with its Skia backend crate `fframes_skia_renderer` `1.5.1-rc.54` (Vulkan on Linux, Metal on macOS). Every crate is fixed in `Cargo.lock`; the two fframes crates are also pinned with `=` in `Cargo.toml`. The Rust compiler is pinned to 1.101.0 in `rust-toolchain.toml` (minimal profile; edition 2024 needs 1.85 or newer). Other pieces of the pipeline, all from the lockfile: `fframes-media` 1.5.1-rc.54, `ffmpeg-sys-fframes` 9.1.1 (a static FFmpeg 9.1 with x264, downloaded prebuilt by its build script), `skia-safe` 0.153.3 (prebuilt Skia), `usvgr` 0.51.0, `serde_json` 1.0.158, `clap` 4.6.10.

**Licence:** MIT. The crate metadata of `fframes`, `fframes_skia_renderer` and `fframes-media` says `license = "MIT"`, and the README ends with "fframes is released under the MIT License". The linked FFmpeg is built with x264, so that binary is GPL; the `libav-agree-gpl` cargo feature is fframes' way of accepting this. `ffmpeg-sys-fframes` is WTFPL, Skia itself is BSD-3-Clause, `usvgr` is MPL-2.0.

All timing, tuning and comparison between settings happens on the benchmark machine (Ubuntu, 12 cores, NVIDIA A100) through the sweep in `sweep.json`. Nothing below is a speed claim; the renders made while writing this were only used to check the picture.

## Layout

```
Cargo.toml, Cargo.lock, rust-toolchain.toml   pinned dependencies and compiler
.cargo/config.toml                            no rustc wrapper (no shared compiler cache), FFmpeg archive cache inside this folder
src/main.rs                                   the command line (fframes' own CLI) and the three tracks
src/lib.rs                                    one Video type that dispatches to the five scenes
src/common.rs, title.rs, cards.rs, effects.rs, footage.rs, long.rs
setup.sh rebuild.sh touch.sh render.sh clean.sh   see Scripts
sweep.json                                    the knobs for the tuned track, for the sweep on the benchmark machine
```

Assets are read from `../../assets` (passed as `--assets`), never copied. Fonts come from `../../assets/fonts` at run time through fframes' `MediaDirectory`, so `Inter` with weights 400, 600 and 700 is all the video sees.

## The command

`./render.sh <scene> <default|tuned|tuned-any-encoder> <output.mp4>` first runs `cargo build --release --locked` (timed and printed as `compile`), then the built program:

```
target/release/fframes-bench --scene <scene> --track <track> --assets <abs path>/assets render -o <output.mp4>
```

`render` is fframes' documented render command (`cargo run --release -- render -o out.mp4` in the project template); the program is a normal fframes `Video` and also answers `frame`, `strip`, `inspect`, `svg`, `audio`, `timeline` and `--renderer cpu|skia-cpu|gpu`, which is how the stills below were made. Compile time and render time are printed separately to stderr, so the compile column and the totals with and without it come from one run.

## Three tracks

**default**: the program that `cargo fframes new` generates (`cargo-fframes/templates/main_skia.rs.tmpl`), with only size, codec and output set. Skia on the GPU is the default backend (SKILL.md, section 2: "The default Skia backend supports native preview on Metal (macOS) and Vulkan"), pipeline `SkiaPipelineConfig { concurrency_policy: MaxPerformance, ..Default::default() }` exactly as in the template, encoder threads = all logical cores, x264 with one thread per segment, frame export `Auto`. The only encoder settings are the ones the methodology asks for: `libx264` with `crf 18`, `preset medium`, `profile high`, yuv420p, 1920x1080 at 30 fps from `Video::WIDTH/HEIGHT/FPS`. Audio: FFmpeg's `aac` at 48 kHz stereo (the rate of `tone.wav`), no limiter, no de-click fades, so the track is at full level.

Why not `EncoderOptions::default()`: with no `codec_params`, fframes opens libx264 with `preset ultrafast, tune animation, profile main, bf 2, crf 23` (`fframes/src/renderer/stream.rs`, `default_codec_options`). `profile main` is not H.264 High, so the default track keeps only the encoder settings the methodology fixes. The template's own `crf 20, preset medium, tune animation` is likewise replaced by `crf 18, preset medium`; `tune animation` is left out so the stream matches the other tools' x264 settings exactly.

**tuned**: the same encoder settings (the methodology forbids changing them), Skia on the GPU, and the worker counts and speed switches read from environment variables so the sweep on the benchmark machine can set them (see `sweep.json`). Without variables the tuned track is the default pipeline: `MaxPerformance` (one GPU context per three threads), `encoder_threads` = logical cores, x264 `threads` 1 per segment, frame export `Auto`, buffer queue 10. `FFRAMES_RENDERER=skia-cpu` or `cpu` switches the backend through fframes' documented `--renderer` flag.

**tuned-any-encoder**: the tuned pipeline with fframes' own fastest codec options: `libx264` `preset ultrafast, tune animation, bf 2` (what `EncoderOptions::default()` opens, see `default_codec_options`) with `crf 18`. x264's ultrafast preset turns the 8x8 transform off, so this stream is H.264 Main (ffprobe), which is one reason the run is reported apart; the two measured tracks are High. `FFRAMES_ANY_ENCODER=<ffmpeg encoder name>` picks another encoder that is in the build. The benchmark machine (NVIDIA A100) has no video encoder, and fframes' prebuilt FFmpeg has no `h264_nvenc`: the `nvidia`, `vaapi` and `qsv` cargo features have no prebuilt archive and compile FFmpeg from source, and `vulkan`/`vulkan-video` (`h264_vulkan`) also switches the decoding of source clips to Vulkan Video (fframes-media `DecodeMode::Configured` tries every enabled hardware decoder). Neither is enabled. The macOS `videotoolbox` feature (`h264_videotoolbox` with hardware frames) works and renders High, yuv420p, but it also turns every source decoder into a VideoToolbox session; it was left out so that the build and the decoding of the clip are the same on both platforms.

## Settings and the page each comes from

| Setting | Value | Source |
|---|---|---|
| render command | `render -o out.mp4` through `fframes::cli` | `skills/fframes-video/SKILL.md` "All commands"; `references/api.md` "The project's command line" |
| backend | `SkiaFFramesRenderer::new_vulkan` / `new_metal` with `SkiaPipelineConfig` | `references/api.md` "Rendering from code"; template `main_skia.rs.tmpl` |
| pipeline defaults | `MaxPerformance`, `encoder_threads = get_thread_count()`, `buffer_queue_size = 10` | template `main_skia.rs.tmpl`; `fframes_skia_renderer/src/skia_pipeline.rs` (`SkiaPipelineConfig`, the three `SkiaPipelineConcurrencyPolicy` variants) |
| worker knobs | `encoder_threads`, `FFRAMES_NUM_THREADS` | README section "Keeping 3D and SVG textures on the GPU": "If memory is limited, lower `SkiaPipelineConfig::encoder_threads` or set `FFRAMES_NUM_THREADS`" |
| x264 threads per segment | 1 (fframes' default for parallel segments); `threads` 0 or N from `FFRAMES_X264_THREADS` | `EncoderOptions::codec_params` docs: "Intermediate segments encode in parallel and default to one codec thread each. Override this with ("threads", "N"), or ("threads", "0")" |
| frame export | `Auto`, `FFRAMES_FRAME_EXPORT=cpu|gpu` | `references/api.md`: "The Skia backend picks the fastest way to hand frames to the encoder ... `.frame_export(SkiaFrameExport::CpuConversion)` turns that off" |
| codecs | cargo features `h264`, `libav-agree-gpl` | README "Codecs": `fframes = { features = ["h264", "libav-agree-gpl"] }` |
| encoder params | `codec_params: [("crf","18"),("preset","medium"),("profile","high")]` | `EncoderOptions::codec_params` ("`ffmpeg -h encoder=libx264` lists the options"); template `main_skia.rs.tmpl` for the form |
| audio | `AudioTrack::new("tone.wav", Second(0.)..Eof)`, no gain; `AudioMixOptions { limiter: None, declick: false }`; audio `sample_rate 48000` | `references/audio.md` (tracks, "The master bus sums linearly and limits peaks at -1 dBFS"); `fframes/src/audio_mix.rs` (`AudioMixOptions`) |
| footage | `Clip::new("clip.mp4", 0.0..10.0)`, `Clip::new("clip.mp4", 2.0..10.0)` then `Clip::new("clip.mp4", 0.0..2.0).at(8.0)`, `image_at_width(.., 480)` | `references/api.md` "Media": "`image_at_width(&frame, ctx, 440)` for a small picture in picture"; `fframes/src/clip.rs` |
| media | fonts via `MediaDirectory::read_folder_with_report`, clip and tone via `DynamicMediaProvider::default().with_video(..).with_audio(..)` | `references/api.md` "Media"; `fframes/src/media_provider.rs` |
| caching structure | static markup literal, animated values in `{}`, opacity on a wrapping `<g>`, blur on a group whose content is static and whose parent carries the transform | `SKILL.md` section 4; `references/api.md` "svgr!" |
| filters | `feGaussianBlur` in rounded-rect shadows and glows, `color-interpolation-filters="sRGB"`, explicit `filterUnits="userSpaceOnUse"` regions | `references/api.md` "Gotchas" (heavy filters: "use Skia"); `usvgr` filter region defaults |
| release profile | `incremental = true`, `codegen-units = 16` | template `standalone.toml.tmpl`: "Cache scene edits with the usual release optimizations and codegen unit count" |
| FFmpeg archive cache | `.cargo/config.toml` sets `FFMPEG_BINARIES_CACHE` to `.cache/ffmpeg-binaries` inside this folder | `ffmpeg-sys-fframes/README.md` and `build_prebuilt.rs` |
| toolchain | Rust 1.101.0 through `rustup` | README "Requirements": "Rust from rustup.rs" |
| system packages (Ubuntu 24.04) | `build-essential pkg-config clang libclang-dev curl ca-certificates libfreetype-dev libfontconfig1-dev libvulkan-dev vulkan-tools` | README "Requirements" (Linux list: clang/libclang for bindgen); `skia-bindings` `build_support/platform/linux.rs` (links freetype and fontconfig through pkg-config); `ash` (links libvulkan) |

## Scenes: how each is drawn and what was checked

Stills were rendered with `fframes-bench --scene <s> frame <frames> -o out/stills/<s>` (Skia GPU) at the comparison frames `round(k·(frames−1)/9)` and read pixel by pixel with a small PNG reader.

**title** (150 frames). Square centred at (960, 360): `Transform { translate: 960,360; rotate: f·1.2°; scale: 0.6 + 0.4·ease(f/20) }` on a rect drawn at (−110,−110). At frame 0 its ink box is exactly 132 px (0.6·220) centred on (959.5, 359.5); at frame 17 the rotated box is 262 px, which is what a 219.7 px rounded square at 20.4° gives. "Hello from code" is centred by advance width (`text-anchor="middle"`): ink centre 961.5, ink bottom 660 = baseline; the subtitle's bottom is 747 (the comma). Bar at frame 149: x 660..1259 (600 px), y 800..807 (8 px), colour #38BDF8; the rect is skipped while its width is 0.

**cards** (150 frames). The background gradient line follows CSS `linear-gradient(135deg)`: direction (sin 135°, −cos 135°), length |1920·sin| + |1080·cos|, so the corners get the end colours; six sampled points (corners and edge midpoints) equal the formula to the unit. Each card is one `<g opacity={e}>` (shadow, fill, border, dot, number, track and fill fade together) inside a `<g transform>` with the computed centre and rotation; the fill colour #0F172A was sampled at three rotated local positions of cards 0, 7 and 59 and matched. At frame 0 every `e` is 0 and no card is visible. The CSS shadow `0 14px 28px rgba(0,0,0,.5)` is a rounded rect in the shadow colour, offset 14 px, through `feGaussianBlur stdDeviation=14` (CSS blur radius B = 2σ), drawn under the card. The filter region is explicit (272×252 px around the card, 4σ margin): usvgr's default region is ±10 % of the shape and would cut the blur. The 1 px inner border is a 1 px stroke on a rect inset by 0.5 px. The track fill is clipped by the track's rounded rect (`clipPath`), so it ends square but starts rounded.

**effects** (150 frames). Each circle is `<g transform=translate(cx,cy)><g opacity="0.7" mix-blend-mode="screen" filter="url(#glow)"><circle r=260 at the origin/>`: the blurred content is static, so the Skia backend can reuse the rasterised glow and only move it. σ = 60 with a 1000×1000 px filter region (4σ margin), `sRGB` colour interpolation (CSS blends in gamma-encoded sRGB). The glass panel has no SVG primitive (no `backdrop-filter` in SVG or fframes), so "what is behind it" is drawn a second time: the background rect and the same eight circles go through `feGaussianBlur stdDeviation=24` (region 1340×656 px) inside a `<g clip-path>` of the 1100×460 r40 panel, then white at 10 % and a 2 px white-at-25 % inner border. Measured on row y=540: outside the panel (116,155,205), inside (132,165,210) = outside + 10 % white, border (162,187,221) = inside + 25 % white. "Effects", Inter 700 at 220 px, is the content of a luminance `<mask>` over a full-frame rect filled with the sheen gradient (`gradientUnits=userSpaceOnUse`, x1 = −shift, x2 = −shift + 2200, `spreadMethod=repeat`, stops 0/0.33/0.66/1). Ink box: x 596..1329 (centre 962.5), bottom 621 for baseline 620 (round letters overshoot by a pixel); the colour inside the glyphs equals the computed gradient at that x to 1/255.

**footage** (300 frames). Main picture: `Clip::new("clip.mp4", 0.0..10.0)`, frame f of the clip on frame f. Frames 0, 167 and 299 of the output are pixel-identical (mean and max difference 0) to `ffmpeg -vf select=eq(n,N)` decoding of the clip, and frame 167 differs from clip frame 166, so the index is exact and the BT.709 limited-range decode is right (fframes' decoder passes the stream's colour space to swscale). Picture in picture: `Clip::new("clip.mp4", 2.0..10.0)` up to frame 239, then `Clip::new("clip.mp4", 0.0..2.0).at(8.0)` = clip frame (f + 60) mod 300, decoded at 480×270 with `image_at_width`; the interior differs from an ffmpeg bicubic scale of clip frame 227 by 0.3 on average (another resampling filter). Position (1392, 762) = 48 px margins; radius 20 through `clip-path`; 4 px white border drawn inside the outline (stroke on a rect inset 2 px, white at x 1392..1395 and y 762..765); shadow σ = 16 offset 12 px as in cards. Lower third: 760×130 r16 #0B1020 at 85 %, left edge −800 + 864·ease((f−15)/24); texts at left 32, baselines 60 and 104; `frame NNN` is the timeline frame. Silent; fframes writes no audio stream for it.

**long** (1800 frames). 160° gradient checked at five points. Bars: for i = 0, 7, 23 the first pixel of the bar colour is at the computed top y (693, 611, 680) and the colour equals the mix of #7C3AED and #38BDF8 by i/23. Clock `MM:SS` of floor(f/30) with `text-anchor="end"` at x 1856 (ink right edge 1853, bottom 91 for baseline 92). Caption: the active caption (`from <= f < to`) is one `<text text-anchor="middle">` at x 960, baseline 920, with one `<tspan>` per word separated by single spaces; the current word `floor((f−from)/(to−from)·words)` is #FFD23F. `assets/captions.json` is `{from,to,words}` data, not fframes' caption format (a file named `captions.json` is fframes' own track format and fails to load without `cues`), so it is parsed once in the constructor with serde. Progress line: 1067 px at frame 1000 (= 1920·1000/1799), y 1072..1079. Audio: `tone.wav` from frame 0 at unity gain, no fades, no limiter, AAC 48 kHz stereo 192 kb/s (fframes' audio encoder defaults).

## What FFrames cannot do, and what was done instead

- **Backdrop blur**: no SVG `backdrop-filter`; the backdrop is drawn twice (second time blurred and clipped). The second copy reuses the cached glow layers; the extra work per frame is one blur of a 1340×656 layer.
- **CSS shadows**: no box-shadow in SVG; `feDropShadow` and a blurred rect are the same picture, the blurred rect was chosen because it keeps the filter on a static shape that the Skia backend can cache.
- **Filter regions**: SVG's default ±10 % region clips any blur; every filter here carries an explicit `userSpaceOnUse` region with a 4σ margin.
- **Default codec options** pin `profile main` (not High) and `tune animation`; both replaced, see above.
- **Hardware encoding on Linux**: no prebuilt FFmpeg with NVENC/VAAPI/QSV, and the `vulkan` feature couples `h264_vulkan` to Vulkan Video decoding of sources. Not enabled. The any-encoder track is x264 ultrafast.
- **Vulkan device choice**: fframes' Vulkan backend takes the first enumerated device (`physical_devices.iter().next()`), with no way to prefer a GPU. If a software Vulkan driver (lavapipe) is installed next to the NVIDIA driver, the loader's order decides. `setup.sh` only installs Mesa's software Vulkan when no Vulkan driver exists at all; set `VK_DRIVER_FILES=/usr/share/vulkan/icd.d/nvidia_icd.json` (or the matching ICD) if both are present.
- **Colour matrix**: fframes converts RGB to YUV with BT.601 by default and tags the stream `smpte170m`; the tag is correct, so the round trip is right, but the stream is not BT.709 like the source clip. Left at the default since the methodology fixes size and codec only.
- **Segment files**: fframes writes one intermediate MP4 per segment into `$TMPDIR/fframes-skia-<uuid>/` and never deletes the folder (its `concat_video_files_with_audio` only reads them). `clean.sh` removes them.
- **Declick fades and limiter** are on by default and would change "full level"; switched off through the documented `AudioMixOptions` fields.
- **captions.json** cannot be a media file for fframes (see long), so the caption layout is done here (one centred `<text>` with `<tspan>`s) rather than with `fframes::captions`.

## Alternatives that exist, for the sweep

These were rendered here to check that they produce the same picture; which is faster is for the sweep on the benchmark machine.

- `--renderer cpu` (the built-in tiny-skia backend) and `--renderer skia-cpu`: the documented backends for a machine without a usable GPU; `FFRAMES_RENDERER` in `sweep.json`.
- `FFRAMES_GPU_CONTEXTS=1` or `2` instead of `MaxPerformance`: fewer Skia GPU contexts.
- `FFRAMES_X264_THREADS=0` (x264 sizes its own thread pool per segment, as a plain `ffmpeg -c:v libx264` does) or `4`: the override fframes documents next to its one-thread-per-segment default. CRF, preset and profile stay the same.
- `FFRAMES_ENCODER_THREADS=6` or `24`: fewer or more frame generators and parallel x264 segments.
- `FFRAMES_FRAME_EXPORT=cpu`: RGBA readback and YUV conversion on the CPU instead of the GPU.
- Not tried, by rule: lowering blur resolution or sample counts, skipping the backdrop blur, drawing the PiP from one decoder (the two clips need different frames), and replacing the text mask by a gradient text fill (the same picture, but the scene says mask; `effects` is the scene that tests masks).

## Scripts

- `setup.sh`: Ubuntu 24.04. Installs the system packages above with `apt` (`sudo`), each one only if `dpkg` does not report it installed, so a machine with some of them (or with FFmpeg itself) only gets what is missing; installs Mesa's software Vulkan only if no Vulkan driver is present; installs `rustup` if there is none (the toolchain itself comes from `rust-toolchain.toml`; `CARGO_HOME` and `RUSTUP_HOME` are honoured, so a redirected cache stays where the harness puts it); runs `cargo clean --release` and then a clean `cargo build --release --locked`, printing the compile time and the disk used by `target/`, `.cache/`, the cargo registry and the toolchains. `.cargo/config.toml` empties `rustc-wrapper`, so a shared compiler cache configured in the user's `~/.cargo/config.toml` (sccache, kache) is not used. The two prebuilt downloads (FFmpeg archives from the `binaries-9.1.1` release of `dmtrKovalenko/rust-ffmpeg-sys`, Skia binaries from the `rust-skia/skia-binaries` release) are what the build scripts of the official crates do on every machine.
- `touch.sh <scene>`: the harness's hook for the rebuild measurement. Changes one colour of that scene's source file by one step (title `#38BDF8`, cards `#1E293B`, effects `#FFFFFF1A`, footage `#94A3B8`, long `#FFD23F`) and flips it back on the next call, so the picture is the same to the eye and the crate recompiles.
- `rebuild.sh`: runs `touch.sh title`, `cargo build --release --locked`, `touch.sh title` again and builds again; both times are printed. Ends with the sources and the binary as they were.
- `render.sh` also prints `harness-metric: compile_s=<s>` and `harness-metric: render_s=<s>` lines for the harness's metric protocol, next to its own stderr summary; the harness's compile column can also come from its own sampling of rustc and linker processes, which is the same `cargo build` step.
- `render.sh`: see "The command". `FFRAMES_RENDERER=gpu|skia-cpu|cpu` picks the backend; the tuned-track variables below are passed through.
- `clean.sh`: removes `$TMPDIR/fframes-*` (the encoded segments of earlier renders, made from the scenes). It keeps `target/` (compiled binary and Rust's code caches), `.cache/` (downloaded FFmpeg archives) and GPU driver caches.

## Disk space

Everything the tool adds is under `tools/fframes` and under the home directory's Rust folders; `setup.sh` prints the sizes with `du` at the end. No browsers, no Node.js, no Docker.

| Folder | What |
|---|---|
| `~/.rustup/toolchains/1.101.0-<target>/` | the pinned Rust toolchain, minimal profile (rustup installs nothing else because `setup.sh` passes `--default-toolchain none`) |
| `~/.cargo/registry/cache/index.crates.io-*/` and `~/.cargo/registry/src/index.crates.io-*/` | the 309 crates of `Cargo.lock` as `.crate` files and as extracted sources; the sparse index cache is shared with other Rust projects |
| `tools/fframes/.cache/ffmpeg-binaries/binaries-9.1.1/` | prebuilt FFmpeg archives downloaded by `ffmpeg-sys-fframes`: `ffmpeg-<target>-avcodec-avdevice-avfilter-avformat-gpl-swresample-swscale-x264.tar.gz` (83 MB for `x86_64-unknown-linux-gnu`) and, for `fframes-media-dir-macro`, `ffmpeg-<target>-avcodec-avdevice-avfilter-avformat-swresample-swscale.tar.gz` (81 MB); sizes from the release page |
| `tools/fframes/target/release/build/ffmpeg-sys-fframes/` | the two static FFmpeg builds extracted with headers, and the compiled `ffmpeg_sys_fframes` rlibs |
| `tools/fframes/target/release/build/skia-bindings/` | the prebuilt Skia binaries, their downloaded archive (kept under `out/.cache/`) and the generated bindings |
| `tools/fframes/target/release/build/` (the rest) and `target/release/deps/` | compiled dependencies |
| `tools/fframes/target/release/incremental/` | Rust's incremental code cache of this crate (the documented release profile keeps it on) |
| `tools/fframes/target/release/fframes-bench` | the program |

## Sweep knobs (`sweep.json`)

All apply to the `tuned` and `tuned-any-encoder` tracks except `FFRAMES_RENDERER` and `FFRAMES_NUM_THREADS`, which are fframes' own switches and apply to every track.

| Variable | Meaning (documented knob) | Default | Candidates |
|---|---|---|---|
| `FFRAMES_GPU_CONTEXTS` | `SkiaPipelineConcurrencyPolicy::Concurrency(n)`: number of Skia GPU contexts | `MaxPerformance` = logical cores / 3 | 1, 2, 3, 4 |
| `FFRAMES_ENCODER_THREADS` | `SkiaPipelineConfig::encoder_threads`: threads that build frame trees and encode; frame generators = 1.5× this with a software encoder | logical cores (`get_thread_count()`) | 6, 12, 24 |
| `FFRAMES_X264_THREADS` | x264 `threads` option per segment (`codec_params`) | 1 (fframes' default for parallel segments) | 0 (auto), 2, 4 |
| `FFRAMES_FRAME_EXPORT` | `SkiaFrameExport`: `auto` (hardware frames, else GPU YUV conversion, else CPU), `gpu` (GPU conversion only), `cpu` (RGBA readback, CPU conversion) | `auto` | `cpu` |
| `FFRAMES_BUFFER_QUEUE` | `SkiaPipelineConfig::buffer_queue_size`: frames waiting between pipeline stages | 10 | 2, 30 |
| `FFRAMES_RENDERER` | `--renderer gpu`, `skia-cpu` or `cpu` (tiny-skia) | `gpu` | `skia-cpu` |
| `FFRAMES_NUM_THREADS` | fframes' global thread count (`fframes::get_thread_count()`); also sets the CPU backend's rayon pool and the default pipeline | all cores | 6, 12 |
| `FFRAMES_ANY_ENCODER` | encoder name for `tuned-any-encoder` | `libx264` (with fframes' fastest codec options) | any other encoder in the build |

For 12 cores, 167 GB of RAM and an A100 the candidates in `sweep.json` are the ones worth a try: the A100 is fast at the blurs and the CPU side (tree building, YUV conversion, x264 medium) is where the time most likely goes, so the x264 thread count per segment and the encoder thread count are the promising directions, with fewer GPU contexts as the other one. Memory is not a constraint there (fframes budgets 8 GB for software encoders).