# neon-triangle: Super Motion 0.2.3 port notes

## Source and assets

The original is FFrames `examples/neon-triangle` at `a97d5803c4` (MIT; a copy is in
`demos/neon-triangle/fframes/examples/neon-triangle`, and FFrames renders its own
unmodified source). This port is `demos/neon-triangle/supermotion/nsh.tsx` (with
`nsh.json`).

Assets in `demos/neon-triangle/assets`, listed in `demos/ASSETS.md`:
- `DMSans-Medium.ttf` and `JetBrainsMono-Regular.ttf`, byte-identical to the FFrames
  example's `media/` fonts (SIL OFL 1.1);
- `triangle.sksl`, the original `examples/neon-triangle/src/shaders/triangle.sksl` of
  FFrames at `a97d5803c4`, unchanged (same SHA-256; MIT), copied from FFrames.

There is no audio and no other asset.

`tools/supermotion/demos.sh neon-triangle <default|tuned|tuned-any-encoder> <output.mp4>`
copies `demos/neon-triangle/assets` into `demos/neon-triangle/supermotion/assets` on
every run (the bundler refuses files outside the project), then runs `supermotion render
nsh.tsx --composition neon-triangle -o <absolute output>` from
`demos/neon-triangle/supermotion`. `default` uses only the encoder flags (`--codec h264
--crf 18 --preset medium --pixel-format yuv420p --encoder ffmpeg --hardware software`);
`tuned` adds `--renderer gpu` when `supermotion doctor --json` reports the GPU check
`ok` (else `cpu`) plus optional `SUPERMOTION_RENDERER`, `SUPERMOTION_CONCURRENCY`,
`SUPERMOTION_SEGMENTS`; `tuned-any-encoder` is tuned with `--hardware auto` and
`--preset ultrafast` (env overrides `SUPERMOTION_ANY_HARDWARE`,
`SUPERMOTION_ANY_PRESET`). The script exports `FFMPEG`/`FFPROBE` when
`tools/supermotion/ffmpeg/bin` exists and prints only
`harness-metric: render_s=<wall time>`. Super Motion 0.2.3 is the ready-made build and
reads TSX directly: there is no compile step and no compile metric.
`SUPERMOTION_DEMO_FRAMES` can pass a frame range for short local checks.

## Super Motion APIs used and why

`nsh.tsx` uses `mount`, `Composition`, `AbsoluteFill`, `useCurrentFrame`,
`loadFontFile`, `RuntimeShader`, `spring`, `interpolate`, `Easing`, `delayRender`,
`continueRender`, `cancelRender` and `signal` from `supermotion`, and `Text`, `View`
and `type ViewStyle` from `nsh`.

- `RuntimeShader` draws the unchanged `triangle.sksl` in Skia's SkSL runtime at
  1100x1080, positioned at `left: 820, top: 0`, with `iResolution: [1100, 1080, 1]`,
  `uYaw`, `uRoll` and `uColor: "#ff2bd6"`. The shader source is imported with
  `import triangleUrl from "./assets/triangle.sksl?url"` and fetched asynchronously with
  `delayRender`/`continueRender` (or `cancelRender` on failure), held in a `signal`
  so the frame renders only once the SkSL text is loaded. RuntimeShader is the direct
  SkSL surface, matching FFrames' `Shader::sksl` instead of translating the shader to
  another language.
- `Text`/`View` draw the title, subtitle and readout with the same layout properties
  as the FFrames SVG (`left`, `top`, `fontFamily`, `fontSize`, `lineHeight`,
  `letterSpacing`, `color`, `opacity`, `translate`, `textShadow`).
- `loadFontFile` registers DM Sans Medium (weight 500 for the title) and JetBrains Mono
  Regular from the demo assets, the same TTF files FFrames embeds.
- `interpolate` with `{ extrapolateLeft: "clamp", extrapolateRight: "clamp" }`, linear
  title flicker keyframes and a `cubic-bezier(0, 0, 0.58, 1)` subtitle fade reproduce
  FFrames' `timeline!` animations; `spring({ frame: frame() - 0.9 * FPS, fps: 60,
  config: { mass: 1, stiffness: 140, damping: 20 } })` reproduces FFrames'
  `Transform::translate(-40, 0) => Transform::translate(0, 0)` spring slide.
- The readout is formatted in TypeScript with `Math.fround` at each arithmetic step,
  Rust's round-half-to-even rule and zero-padding to 3 digits, matching Rust's
  `"yaw {:03.0}°  roll {:03.0}°  frame {:03}"` formatting (see below).

There is no compile step: the shader text, fonts, layout and timelines are TSX/assets read
directly by the ready-made Super Motion binary.

## Parity with FFrames

- 1920x1080, 60 fps, 360 frames (6 s), black background, silent; no 3D scene, camera,
  lights, shadows, bloom, depth of field or MSAA, as in FFrames.
- Shader: same `triangle.sksl` source unchanged (per `demos/ASSETS.md`); 1100x1080
  element at x=820, y=0; `iResolution` 1100x1080x1 (FFrames' shader element size);
  `uYaw = (seconds * TAU) / 4`, `uRoll = (seconds * TAU) / 12` computed with f32
  rounding in the same operation order as FFrames' f32 `seconds * TAU / 4.0`;
  `uColor = "#ff2bd6"` CSS colour converted by Super Motion for the vec4 uniform.
  Measured against FFrames reference PNGs at frames 45 and 180 (raw RGB decode,
  x >= 820 excluding the y 690-725 band where the subtitle overlaps the shader): the
  largest per-channel difference in the shader picture is 1/255 at both frames. Full-frame
  differences are confined to the text/title glow overlays.
- Title: DM Sans Medium (weight 500), `NEON` 190 px, baseline y 480, x 140, tracking 6;
  `TRIANGLE` 104 px, baseline y 620, x 146, tracking 14; white `#ffffff`; opacity from
  the flicker timeline `[0.20,0.24] 0->1, [0.30,0.33] 1->0.15, [0.40,0.43] 0.15->1,
  [0.56,0.58] 1->0.4, [0.66,0.80] 0.4->1` (linear, clamped), represented by the same
  breakpoint arrays in `TITLE_FLICKER_S`/`TITLE_FLICKER`.
- Subtitle: JetBrains Mono Regular 30 px, `#f5d0fe`, x 148, baseline y 720; opacity
  fades 0 -> 1 over 0.9..1.5 s with `Easing::EaseOut` (cubic-bezier(0,0,0.58,1));
  slides from x -40 to 0 with a spring (mass 1, stiffness 140, damping 20) starting at
  0.9 s. The readout is JetBrains Mono Regular 24 px, `#a78bfa`, x 148, baseline y 1000,
  fades with the subtitle but does not slide (FFrames also applies only `opacity` to the
  readout text, while the slide transform is on the subtitle group).
- Readout: `degrees(angle) = f32(f32(angle * 57.29577951308232) % 360)`, rounded with
  Rust's halves-to-even rule and padded to 3 digits; frame index padded to 3 digits; the
  resulting string is `yaw NNN°  roll NNN°  frame NNN` with the degree sign U+00B0 and two
  spaces between fields. `f32Angle(seconds, period) = f32(f32(f32(seconds) * TAU) /
  f32(period))` applies `Math.fround` in the same order as FFrames' f32 expression.
  The displayed readouts matched the FFrames reference text at the compared frames
  (frames 45 and 180 inspected; re-check all reference frames after any timing edit).
- Text baselines and letter spacing: FFrames places SVG `<text>` by baseline x/y with
  `letter-spacing`; Super Motion's NSH `Text` is positioned by its box top/left, so the
  port compensates by using `left = x - tracking / 2` and
  `top = baseline - size * ascender` with measured font ascent/line-height constants
  `DM_ASCENT = 0.992`, `DM_LINE = 1.302` (DM Sans) and `MONO_ASCENT = 1.02`,
  `MONO_LINE = 1.32` (JetBrains Mono). The half-tracking left shift compensates for
  NSH's letter-spacing placement relative to SVG's glyph origin. These constants are
  empirical layout compensation for the current fonts; re-measure if the fonts or text settings change.
- Title glow: FFrames uses one SVG filter over both title lines: two Gaussian blurs of
  `SourceAlpha` with stdDeviation 5 (tight) and 18 (wide), merges them, tints the merged
  alpha with `#ff2bd6`, then merges the tinted glow twice with `SourceGraphic`.
  Super Motion's NSH `Text` has no SVG filter; the port draws the title twice in
  `#ffffff` with no shadow as the white core, plus four magenta glow layers
  (`GLOW_PASSES = [TIGHT, WIDE, TIGHT, WIDE] = [10, 36, 10, 36]` px CSS text-shadow blur;
  CSS blur radius 2*sigma corresponds to stdDeviation 5 and 18) in which the text fill is
  `transparent` and `textShadow: "0 0 <blur>px #ff2bd6"`. All glow passes sit inside one
  `View` with the flicker opacity, and the white core is drawn above them. The glow math
  is therefore two tight + two wide Gaussian blurs over two lines (4 text-shadow draws)
  instead of one SVG filter with two Gaussian blurs and source-over filter merges; the
  halo profile/faint tail differs slightly, and it does a different amount of blur work
  (four text-shadow blur passes versus two filter blurs, a work difference in FFrames'
  favour at the filter-blur stage; the SVG filter graph has its own composite work).
  The pass order is tight, wide, tight, wide with transparent fills, matching the original
  filter's merge order as closely as NSH text shadows allow; radii were tuned against the
  FFrames references.
- Font rasterisation: both tools load the same DM Sans Medium and JetBrains Mono Regular
  files, but FFrames rasterizes SVG text through Skia's SVG renderer while Super Motion
  draws NSH `Text` (Skia text layout/AA with text shadows). Glyph edges, kerning and
  subpixel positions differ slightly; this plus the glow approximation accounts for the
  remaining full-frame pixel differences at frames 45 and 180 (full-frame max channel
  differences were much larger at anti-aliased text/shadow edges even though positions
  and text match). The f32 frame seconds expression `f32(f32(frame) / f32(60))` is used
  for the shader uniforms and timelines, matching FFrames `Frame::seconds()`; frame-60
  subtitle opacity and slide also match the FFrames binary (opacity 0.26034, slide
  -25.62254).
- `supermotion check nsh.tsx` reports 0 errors and one expected warning:
  `MOTION_W012` at frame 359 for the changing readout (3 words on screen 0.02 s). The
  readout changes every frame by design (frame counter/angles), so this warning is
  expected and is not a scene error.

FFrames reference frames are in `demos/neon-triangle/reference/` (0, 45, 90, 180, 270,
359). Comparison stills in `demos/neon-triangle/supermotion/out/` cover frames 0, 45, 90,
180, 270 and 359 against those lossless references; title/subtitle/readout bounds match
within about 1 px (white title core bbox x 154..669 vs 153..670 at frames 90/180, same
y-range; glow/AA differences are rasterizer differences).

## Differences vs FFrames (picture and work, both directions)

- **Shader:** no difference in the shading maths: both run the identical unchanged
  `triangle.sksl` in Skia SkSL (FFrames `Shader::sksl`, Super Motion
  `RuntimeShader`), at the same 1100x1080 element position and with the same uniforms;
  measured shader-region difference is at most 1/255 at frames 45 and 180. Super Motion's
  `RuntimeShader` runs on the GPU painter and on its CPU software fallback per its
  documentation, so no shader work is dropped on the tuned CPU painter.
- **Title glow:** implementation/work difference described above: four NSH
  `textShadow` passes (two tight, two wide) over transparent text plus a white core, vs
  one SVG filter with two `feGaussianBlur` passes, tint/composite and two glow merges.
  Approximates the same two-sigma glow; faint halo shape/intensity differs slightly.
- **Text rasterisation / layout:** NSH `Text` vs FFrames SVG text (both Skia-backed but
  different layout/hinting/AA paths and text-shadow blur implementation); ascender and
  half-tracking compensation approximates SVG baseline/letter-spacing positions, so small
  glyph-edge/subpixel differences remain. The transparent-fill glow pass also relies on
  NSH painting text shadows for transparent text; this is specific to the current NSH painting path.
- **Work balance:** the shader work is identical; the two text lines are drawn more times
  in Super Motion's glow (4 glow passes + 1 white pass vs source text filtered once with
  two blurs), while FFrames pays for an SVG filter graph/composite; neither removes title
  passes, subtitle, readout or shader. No post-processing, bloom, DoF, shadows, lights or
  audio exist in either, and the shader is a full-frame-rate 2D pass in both.

## Checks

- `tools/supermotion/demos.sh` argument validation (0/1/2/bad demo/bad track), relative
  output path from another working directory, all three track flag sets and asset copy
  were tested (stub binary for flag checks; real short renders of the `neon-triangle`
  `default` and `tuned` tracks with `SUPERMOTION_DEMO_FRAMES=0-1`/`0-0` wrote H.264
  High, yuv420p, 1920x1080, 60 fps, no audio).
- `supermotion check nsh.tsx` on the current source: 0 errors, 1 `MOTION_W012` warning
  for the changing readout at frame 359 (expected).
- Shader region compared pixel-by-pixel with FFrames reference PNGs at frames 45 and 180
  (max per-channel difference 1/255, excluding the subtitle overlap band y 690-725 at
  frame 180); full-frame title/glow differences remain due to text rasterisation and the
  glow approximation.
- Lossless reference frames 0, 45, 90, 180, 270, 359 inspected: shader region matches
  within 1/255, triangle position/orientation and readout strings match, title/subtitle
  bounds within about 1 px. Full-frame SSIM against the lossless FFrames PNGs (ffmpeg
  ssim): frame 0 0.99998, 45 0.98766, 90 0.98554, 180 0.98549, 270 0.98549, 359
  0.98548; remaining differences are text AA and the glow implementation.
