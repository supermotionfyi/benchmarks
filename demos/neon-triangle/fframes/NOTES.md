# neon-triangle: FFrames original demo notes

The original FFrames `examples/neon-triangle` video, unmodified except for
`encoder.patch`, rendered with `fframes 1.5.1-rc.54` and Rust 1.101.0. The
original full-frame SkSL fragment shader, blurred title, and 360-frame 60 fps
timeline are kept.

## Setup and run

- `setup.sh`: copies `examples/neon-triangle` into ignored `build/`, applies
  `encoder.patch`, then runs `cargo build --release --locked`; no soundtrack is
  generated.
- `tools/fframes/demos.sh neon-triangle <default|tuned> <output.mp4>`: builds the
  release workspace and runs `build/target/release/neon_triangle_example_bin render
  -o <output>`. It prints `harness-metric: compile_s=` and
  `harness-metric: render_s=`.
- `clean.sh`: removes FFrames' temporary `fframes-*` segment folders; keeps the
  compiled `build/` tree and caches.
- `default` and `tuned` are the same command. The only upstream runtime knob found
  is `FFRAMES_NUM_THREADS`, read by `get_thread_count()` if set and passed
  through unchanged. The original `main.rs` uses
  `SkiaPipelineConfig::default()`, whose concurrency policy is `OnePipeline`
  (one Skia GPU context) rather than the `MaxPerformance` policy hard-coded in
  the arm and svg-in-3d examples; changing that would be a pipeline source edit,
  so it was left as the original.

## Encoder patch

`encoder.patch` changes only the x264 option list in
`examples/neon-triangle/src/main.rs` (with the existing `--video-codec` default
still `libx264`):

| setting | original | patched |
|---|---|---|
| codec params | `crf 16, preset slow` | `crf 18, preset medium, profile high` |

The output is H.264 High, yuv420p, 1920x1080, 60 fps. This is an encoder-only
change required by the methodology; it does less encoding work than the original
slow/crf16 setting.

## Linux 3D GPU path

Although this demo has no 3D scene, it needs Skia's GPU surface for the SkSL
shader. On Linux the target dependency enables `fframes_skia_renderer` with
`vulkan`, `cli`, and `fframes_native_player` with `vulkan` and `audio`;
`main.rs` registers `SkiaRenderers::gpu(SkiaPipelineConfig::default())`, and the
CLI creates a `SkiaVulkanCtx` (Vulkan on Linux, Metal on macOS) for the shader
and frame renderer. The source comment notes that the tiny-skia CPU backend
(`--renderer cpu`) draws nothing where the shader runs, so the GPU backend is the
only valid one for the picture. `setup.sh` installs `libvulkan-dev`,
`vulkan-tools`, `libfreetype-dev`, `libfontconfig1-dev`, `clang`,
`libclang-dev`, `pkg-config`, and `libasound2-dev`. It installs Mesa's
software Vulkan only when no Vulkan ICD exists; on a GPU machine
`harness/gpu-driver.sh` registers the NVIDIA driver, and
`tools/fframes/demos.sh` selects the NVIDIA ICD with `VK_DRIVER_FILES` when
present and unset, because FFrames takes the first Vulkan device. The example
has no `--cpu` flag; `--renderer cpu` would omit the shader picture and is not a
usable fallback.

## Work and picture differences

- No scene, shader, title layout, frame count (360), fps (60), or resolution was
  changed. The only original-source difference is the encoder option patch above.
- The original example's `OnePipeline` pipeline policy is kept; unlike arm and
  svg-in-3d it does not use `MaxPerformance`. `FFRAMES_NUM_THREADS` still affects
  its thread count when set; both tracks are otherwise identical.
- No audio track exists in the original and none is added.
- No Linux build or run was performed on this machine; all checks below ran on
  macOS arm64 with no timings reported.

## Checks actually run here

- The ignored `build/` tree and patched binary were already present from
  earlier work in this worktree; a clean build was not rerun in this pass.
- `build/target/release/neon_triangle_example_bin render 2s..3s -o
  out/short_check.mp4` rendered 60 frames; ffprobe: H.264 High, yuv420p,
  1920x1080, 60 fps, 1.000 s, no audio. Four sampled frames from a contact sheet
  were inspected: the pink neon triangle changes orientation, the glowing
  `NEON TRIANGLE` title and footer/timecode are visible, and the dark background
  is intact.
- `tools/fframes/demos.sh` was also run on a 0.2 s range for this demo on the
  `tuned` track and printed both `harness-metric:` lines; the output was H.264
  High, yuv420p, 12 frames.
- An older `demos/neon-triangle/fframes/out/short.mp4` was already present from
  earlier work; it was not used for the fresh check above.
