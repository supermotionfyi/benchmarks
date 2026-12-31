# svg-in-3d: FFrames original demo notes

The original FFrames `examples/svg-in-3d` video, unmodified except for
`encoder.patch`, rendered with `fframes 1.5.1-rc.54` and Rust 1.101.0. The
original four-level nested render (logo svgr image -> cube 3D render -> UI svgr
image -> monitor 3D render -> frame svgr) is kept as written.

## Setup and run

- `setup.sh`: copies `examples/svg-in-3d` into ignored `build/`, applies
  `encoder.patch`, then runs `cargo build --release --locked`; no soundtrack is
  generated because this demo is silent.
- `tools/fframes/demos.sh svg-in-3d <default|tuned> <output.mp4>`: builds the
  release workspace and runs `build/target/release/svg-in-3d render -o <output>`.
  It prints `harness-metric: compile_s=` and `harness-metric: render_s=`.
- `clean.sh`: removes FFrames' temporary `fframes-*` segment folders; keeps the
  compiled `build/` tree and downloaded caches.
- `default` and `tuned` are the same command. The original `main.rs` already
  chooses Skia GPU with `SkiaPipelineConcurrencyPolicy::MaxPerformance`; the only
  upstream runtime knob found is `FFRAMES_NUM_THREADS`, read by
  `get_thread_count()` when set and passed through unchanged.

## Encoder patch and the h264 feature

`encoder.patch` changes `examples/svg-in-3d/src/main.rs` only to add the
methodology's encoder options (the original had no `video_encoder_options`
override): preferred encoder `libx264`, `crf 18`, `preset medium`,
`profile high`.

One build-setting correction was needed in this workspace: the original
`examples/svg-in-3d/Cargo.toml` does not enable FFrames' `h264` feature, so the
first build fell back to `mpeg4` and rejected `profile high`. The workspace
`demos/svg-in-3d/fframes/Cargo.toml` now enables `fframes` features
`h264`, `libav-agree-gpl`, and `build-portable` in its workspace dependency
(the same features `arm` and `neon-triangle` already request for their non-Windows
targets). The original example sources in `examples/` and `Cargo.lock` are
unchanged. With this feature, the patched binary produces H.264 High, yuv420p,
1920x1080, 30 fps, and the prebuilt static FFmpeg includes libx264; no other codec
or scene code was changed.

## Linux 3D GPU path

The original Linux target dependencies request `fframes_skia_renderer` features
`vulkan` and `wgpu`, and the `renderer` feature enables `fframes/wgpu`. In
`main.rs`, Linux creates `SkiaVulkanCtx::new(WIDTH, HEIGHT)` and
`SkiaFFramesRenderer::new_vulkan(&gpu, pipeline)` with `MaxPerformance`. The
Skia Vulkan context is opened as a wgpu device through the `vulkan_wgpu` interop
(`fframes_skia_renderer/src/backends/vulkan_wgpu.rs`): the 3D cube and monitor
render with wgpu on the same Vulkan device and their images stay on the GPU for
Skia to sample and to use as svgr textures; the nested svgr levels remain on the
shared device. macOS uses the equivalent `metal-wgpu` Metal path. `setup.sh`
installs `libvulkan-dev`, `vulkan-tools`, `libfreetype-dev`,
`libfontconfig1-dev`, `clang`, `libclang-dev`, `pkg-config`, and
`libasound2-dev` (the native player crate links audio support). It installs
Mesa's software Vulkan only when no Vulkan ICD exists; `harness/gpu-driver.sh`
registers the NVIDIA driver on Colab, and `tools/fframes/demos.sh` selects the
NVIDIA ICD with `VK_DRIVER_FILES` when present and unset, because FFrames takes
the first Vulkan device. `--cpu` is the original example's software-rasterizer
plus tiny-skia fallback; it was not used for the benchmark tracks.

## Work and picture differences

- The original nested svgr/3D work, geometry, lighting, textures, camera motion,
  frame count (240), frame rate (30 fps), and size (1920x1080) are unchanged.
  No work was removed or added beyond required build/encoder configuration.
- The only source change is the encoder patch (`crf 18 / preset medium / profile
  high`) needed for the methodology's H.264 High output; the original example's
  encoder defaults were not fixed to x264 High. Enabling the `h264` feature in
  the workspace is a build feature correction, not a scene change; without it
  FFrames falls back to MPEG-4 Part 2 and the patched profile option fails.
- No audio track exists in the original and none is added.
- The decoded output is checked on short local ranges only; no timings from this
  machine are reported. No Linux build or run was performed here.

## Checks actually run here

- After adding the workspace `h264` feature,
  `FFRAMES_DEMO_SKIP_APT=1 ./setup.sh` completed in `demos/svg-in-3d/fframes`
  (Rust 1.101.0, locked release build).
- `build/target/release/svg-in-3d render 2s..3s -o out/short.mp4` rendered 30
  frames; ffprobe: H.264 High, yuv420p, 1920x1080, 30 fps, 1.000 s, no audio.
  Four sampled frames from a contact sheet were inspected: the monitor, stand,
  shadow, screen UI, 3D cube with svgr faces, progress bar, captions and dark
  gradient all render correctly.
- `tools/fframes/demos.sh` was also run on a 0.2 s range for this demo on the
  `tuned` track and printed both `harness-metric:` lines; the output was H.264
  High, yuv420p, 6 frames.
