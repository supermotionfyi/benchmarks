# arm: FFrames original demo notes

The original FFrames `examples/arm` video, its unmodified source, from
`a97d5803c4`, rendered with `fframes 1.5.1-rc.54`. The 3D scene (jointed robot
arm, lab, shadows, bloom, particles, extruded letters, reflections) is the original
`examples/arm` work; no scene geometry, lighting, frame count, or audio logic was
changed.

## Setup and run

- `setup.sh`: copies `examples/arm` into ignored `build/`, applies
  `encoder.patch`, runs `cargo build --release --locked` (Rust 1.101.0), then runs
  the original `arm-soundtrack` binary into `build/examples/arm/dynamic_media`.
  The soundtrack is generated from source and is not read from `demos/arm/assets`.
  The setup script's `bins` list is quoted so both built binaries are listed.
- `tools/fframes/demos.sh arm <default|tuned> <output.mp4>`: builds the release
  workspace with Cargo, then runs `build/target/release/arm render -o <output>`.
  It prints `harness-metric: compile_s=` and `harness-metric: render_s=`.
- `clean.sh`: removes FFrames' temporary `fframes-*` segment folders; keeps the
  compiled `build/` tree and generated soundtrack, as listed by the script.
- `default` and `tuned` run the same command. The original binary already uses the
  GPU Skia backend with `MaxPerformance` and all logical cores. The only upstream
  runtime knob found is `FFRAMES_NUM_THREADS`, which the original `get_thread_count()`
  reads from the environment if set; the script passes it through untouched.

## Encoder patch and tracks

`encoder.patch` changes only `examples/arm/src/main.rs` encoder settings:

| setting | original | patched |
|---|---|---|
| preferred encoder | `libx264` | `libx264` |
| `crf` | `17` | `18` |
| `preset` | `medium` | `medium` |
| `tune` / `profile` | `tune film` | `profile high` |

The patched output is H.264 High, yuv420p, 1920x1080, 60 fps. The audio mix
(master gain 6.5 dB, limiter ceiling -1.3 dB) is unchanged. On the short local
sample, ffprobe reports AAC stereo at 44.1 kHz; the generated WAVs themselves are
48 kHz stereo.

## Linux 3D GPU path

The original Linux target dependencies request `fframes_skia_renderer` features
`vulkan` and `wgpu`, and the `renderer` feature enables `fframes/wgpu` (which
turns on `fframes_three_d/gpu`). In `main.rs`, Linux creates
`SkiaVulkanCtx::new(1920, 1080)` and `SkiaFFramesRenderer::new_vulkan(...)` with
`SkiaPipelineConcurrencyPolicy::MaxPerformance`. With the `wgpu` interop feature,
Skia exposes its Vulkan device to wgpu (`fframes_skia_renderer/src/backends/vulkan_wgpu.rs`);
the 3D scene renders with wgpu on that same device and its texture stays on the GPU
for Skia to sample. macOS uses the equivalent `metal-wgpu` / Metal path.
`setup.sh` installs `libvulkan-dev`, `vulkan-tools`, `libfreetype-dev`,
`libfontconfig1-dev`, `clang`, `libclang-dev`, `pkg-config`, and
`libasound2-dev` (needed by the native player's audio dependency). It installs
Mesa's software Vulkan driver only when no Vulkan ICD is present; on a machine with
NVIDIA hardware, `harness/gpu-driver.sh` registers the driver. `tools/fframes/demos.sh`
also selects the NVIDIA ICD with `VK_DRIVER_FILES` when present and unset, because
FFrames takes the first Vulkan device. `arm --cpu` uses the software rasterizer and
tiny-skia CPU path instead; it was not used for the benchmark tracks.

## Work and picture differences

- Only the encoder patch differs from the original source. No work was removed or
  added in the scene; the original GPU 3D and Skia pipeline are used on both tracks.
- The original example's encoder settings are replaced by the methodology's
  `crf 18 / preset medium / profile high`. This changes only encoding settings,
  not the scene or frame content.
- The checked-in `demos/arm/assets` textures are not read by this FFrames demo
  (it builds its textures in code); the current assets match the generator output
  (see below), so ports that load the assets see the same generated textures.
- No Linux build or run was performed on this machine. All verification below was
  done on macOS arm64 with `FFRAMES_DEMO_SKIP_APT=1`; no timings from this machine
  are reported.

## Generator checks

Run from the repository root. The generators write only under ignored `build/`;
`demos/arm/assets` is never written.

Soundtrack (original `examples/arm` bin `arm-soundtrack`):

```sh
(cd demos/arm/fframes/build && ./target/release/arm-soundtrack)
```

This writes `build/examples/arm/dynamic_media/*.wav` (the same location
`setup.sh` uses). Comparing the 18 generated WAVs with
`demos/arm/assets/*.wav` gives 18/18 byte-identical files (matching SHA-256,
names, and sizes): `blink.wav`, `boot.wav`, `clatter.wav`, `curious.wav`,
`grip.wav`, `happy.wav`, `lights.wav`, `music.wav`, `pat.wav`,
`place.wav`, `proud.wav`, `room.wav`, `scratch.wav`, `servos.wav`,
`sigh.wav`, `tada.wav`, `uhoh.wav`, `whoosh.wav`.

Procedural lab textures (a pinned verification crate that includes the original
`examples/arm/src/lab.rs` and `effects.rs`, with no changes to the original
files):

```sh
(cd demos/arm/fframes/texture-gen && cargo run --release --locked -- ../build/generated-textures)
python3 demos/arm/fframes/compare-textures.py demos/arm/assets demos/arm/fframes/build/generated-textures
```

`texture-gen` is a verification helper only; `setup.sh` and `demos.sh` do not
build or use it. Its `Cargo.lock` pins all crates, with `fframes =1.5.1-rc.54`
and `image =0.25.10`. The comparison reads RGBA PNGs and reports differences; it
exits 0 when every file is identical and 1 otherwise. Against the current
`demos/arm/assets`, it reports all six PNGs identical (exit 0):

| file | size | SHA-256 (asset = generated) | result |
|---|---|---|---|
| `floor-color.png` | 1024x1024 | `0d38d410f87f6e4c...` | identical (0 differing bytes) |
| `floor-ao-rough.png` | 512x512 | `0068b0f23cdd922c...` | identical (0 differing bytes) |
| `floor-normal.png` | 1024x1024 | `089d41c22f5c3fd1...` | identical (0 differing bytes) |
| `hazard.png` | 64x64 | `ff73a05028485bc1...` | identical (0 differing bytes) |
| `screen.png` | 256x160 | `6a98fbb0eed6428f...` | identical (0 differing bytes) |
| `grid.png` | 512x512 | `5faabbbda72ae4f7...` | identical (0 differing bytes) |

The generated dimensions follow the current source: `floor_textures()` uses
`size = 1024` for color and normal maps and `size / 2` for the AO/rough map;
the checked-in assets now match those dimensions and bytes. The older
512-size/grid mismatch reported earlier in this worktree is superseded by the
current assets and is stale; the asset files were not modified by this check.

## Checks actually run here

- `FFRAMES_DEMO_SKIP_APT=1 ./setup.sh` completed in `demos/arm/fframes` (release
  build with locked Rust 1.101.0, soundtrack generated).
- `build/target/release/arm render 7s..8s -o out/short.mp4` rendered 60 frames;
  ffprobe: H.264 High, yuv420p, 1920x1080, 60 fps, 1.000 s, AAC stereo; four
  sampled frames from a contact sheet were inspected and show the lab, robot arm,
  letters, HUD and lighting correctly.
- `tools/fframes/demos.sh` was also run on a 0.2 s range for this demo and printed
  both `harness-metric:` lines; the output was valid H.264 High yuv420p 12 frames.
- The soundtrack and texture generator comparisons above were run; no asset was
  overwritten.
