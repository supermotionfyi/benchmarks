# svg-in-3d: Super Motion 0.2.3 port notes

## Source and assets

The original is FFrames `examples/svg-in-3d` at `a97d5803c4` (MIT; a copy is in
`demos/svg-in-3d/fframes/examples/svg-in-3d`, and FFrames renders its own unmodified
source). This port is `demos/svg-in-3d/supermotion/nsh.tsx` (with `nsh.json`). It keeps
the original four nested levels: logo SVG 256x256 -> cube 3D 480x480 -> UI SVG 1280x800
-> monitor 3D 1920x1080 -> frame.

Assets in `demos/svg-in-3d/assets`, listed in `demos/ASSETS.md`: `DMSans-Medium.ttf`
and `JetBrainsMono-Regular.ttf`, byte-identical to `examples/svg-in-3d/media` (SIL OFL
1.1). There is no audio in the original or the port, and no other asset.

`tools/supermotion/demos.sh svg-in-3d <default|tuned|tuned-any-encoder> <output.mp4>`
copies `demos/svg-in-3d/assets` into `demos/svg-in-3d/supermotion/assets` before every
render (the bundler refuses files outside the project), then runs `supermotion render
nsh.tsx --composition svg-in-3d -o <absolute output>` from `demos/svg-in-3d/supermotion`.
`default` uses only the benchmark encoder flags (`--codec h264 --crf 18 --preset medium
--pixel-format yuv420p --encoder ffmpeg --hardware software`); `tuned` adds
`--renderer gpu` when `supermotion doctor --json` reports the GPU check `ok` (else
`cpu`) and optional `SUPERMOTION_RENDERER`, `SUPERMOTION_CONCURRENCY`,
`SUPERMOTION_SEGMENTS`; `tuned-any-encoder` is tuned with `--hardware auto` and
`--preset ultrafast` (env overrides `SUPERMOTION_ANY_HARDWARE`,
`SUPERMOTION_ANY_PRESET`). The script exports `FFMPEG`/`FFPROBE` when
`tools/supermotion/ffmpeg/bin` exists and prints only
`harness-metric: render_s=<wall time>`. Super Motion 0.2.3 is the ready-made build and
reads TSX directly: there is no compile step and no compile metric.
`SUPERMOTION_DEMO_FRAMES` can pass a frame range for short local checks.

## Super Motion APIs used and why

`nsh.tsx` uses `mount`, `Composition`, `AbsoluteFill`, `useCurrentFrame`,
`loadFontFile`, `Scene3D`, `Light`, `Group3D`, `CustomMesh3D`, `Mesh`,
`svgTexture`, `sceneDesc`, and types from `supermotion`, plus `Image` and `Text` from
`nsh`.

- `Scene3D` (monitor) has a reactive orbit camera, `environment="studio"`,
  `shadows`, `antialias={2}`, `toneMapping="neutral"`, and one directional `Light`
  (intensity 2.5, `shadowMapSize={2048}`, `shadowSoftness={1.5}`,
  `shadowBounds={1.4}`); a second `Scene3D` description via `sceneDesc` renders the
  480x480 cube with its own camera, studio environment, one directional light (intensity
  2.0, 2048 map, softness 1.5), Neutral tone mapping, antialias 2 (4x MSAA) and shadows.
- `CustomMesh3D` uses the port's own `makeRoundedBox`/`makePlane` builders to match
  FFrames' rounded-box segment layout and UVs for the bezel (1.84x1.2x0.09, radius 0.035,
  4 segments), base (0.8x0.04x0.42, radius 0.02, 3 segments), cube (1x1x1, radius 0,
  1 segment) and screen plane (1.68x1.05). The neck is a `Mesh geometry="frustum"` with
  bottom radius 0.06, top radius 0.05, height 0.62 and 24 segments, matching FFrames'
  capped `Geometry::cylinder(0.05, 0.06, 0.62, 24)` (side and both caps).
- `svgTexture` rasterizes the logo (256x256) and the live 1280x800 UI SVG with the
  registered font families. Its `embeds` option takes the `sceneDesc` cube scene, which
  `svgTexture` renders to a 480x480 image and places at the UI's `<image href="embed:cube">`
  position, reproducing FFrames' nested `cube_renderer` render. The logo SVG is constant so
  the texture cache can reuse it across frames, while the UI SVG changes every frame
  (timer, frame number, bar width) and is rasterized each frame.
- `<Image src={ROOM_URI}>` draws the frame's radial room gradient as an SVG data URI;
  the caption is an NSH `<Text>` (`left: 96, top: 984, fontSize: 34, lineHeight: 34,
  color: "#8b949e"`, DM Sans) at the bottom; it matches FFrames' caption ink box
  (x 97..1188, y 985..1017 at 1920x1080, same baseline rows). The earlier data-URI SVG
  caption was replaced because its SVG text shaping was about 6 px wider.
- `loadFontFile` registers DM Sans Medium and JetBrains Mono Regular for both `svgTexture`
  SVG text and NSH text. The cube rotation is passed as a column-major matrix from
  `eulerXyzMatrix(t*0.7, t*1.1, 0.25)`; the monitor body yaw is `sin(t/8*2*pi)*52`
  degrees, as in FFrames.

No compile step: the scene, SVG strings, nested scene descriptions and matrices are TSX
and are evaluated by the ready-made Super Motion binary at render time.

## Parity with FFrames

- 1920x1080, 30 fps, 240 frames (8 s), silent, as the original.
- Monitor scene: bezel `rounded_box(1.84, 1.2, 0.09, 0.035, 4)` at (0, 1.32, 0) with
  material `#2a2d33`, metalness 1, roughness 0.35, clearcoat 0.6, clearcoat roughness
  0.05; screen plane `1.68 x 1.05` at local z 0.0455 with unlit white material and UI
  texture; capped neck cylinder radii bottom 0.06/top 0.05, height 0.62, 24 segments at
  (0, 0.5, -0.06); base `0.8 x 0.04 x 0.42` radius 0.02, 3 segments at
  (0, 0.2, -0.06); floor plane 20x20 at y 0.18 with `shadowCatcher: 0.55`, receiving
  shadows and not casting them; one directional light white intensity 2.5 at
  [2.5, 7.05, 3.94] with target [0, 1.05, -0.06], which has the same direction vector
  (2.5, 6.0, 4.0) as FFrames' sun at (2.5, 6, 4); shadow map 2048, softness 1.5.
- Camera: perspective 30 degrees, target (0, 1.1, 0), distance 4.6, azimuth
  `12*sin(0.4*t)` degrees, elevation 9 degrees; body yaw `sin(t/8*TAU)*52` degrees;
  port sets near 0.05 and far 500 to match FFrames' defaults. Tone mapping Neutral,
  exposure 1, MSAA 4, shadows enabled, no bloom/DoF/post, matching FFrames'
  `Renderer::new(WIDTH, HEIGHT).tone_mapping(Neutral)` defaults.
- Cube level: rounded box 1x1x1 (radius 0 -> box topology with zero-radius custom mesh)
  rotated `euler(t*0.7, t*1.1, 0.25)`, white standard material roughness 0.35 with the
  logo map, camera perspective 35 at (0, 0, 3.4), one directional light intensity 2.0 at
  (2, 3, 4), environment studio, Neutral tone mapping, MSAA 4, shadow map 2048, rendered
  at 480x480 into the UI's 480x480 image slot at (88, 172) inside the 528x528 card.
- Logo SVG: 256x256 blue square `#2f81f7`, white inset rounded stroke rect (14,14,228,
  228, rx 28, stroke 10), white DM Sans 116 px `ff` centred at x 128 baseline 168.
- UI SVG: 1280x800 `#0d1117` background, `#161b22` title bar 96 high, red/yellow/green
  circles at (52/88/124, 48) r 12, DM Sans 38 `ctx.render_svgr` at x 168 y 62, JetBrains
  Mono 40 timer right-aligned at x 1232 y 64, `#161b22` card rect (64,148,528,528,rx24),
  embedded cube image, four JetBrains Mono 34 coloured arrow rows at x 660 baselines
  236/296/356/416, DM Sans 30 `frame N` at 660/520, progress track (660,600,540,18,rx9)
  and fill width `18 + 522*(t/8)`; timer string `m:ss.cc` from
  `round(t*100)` centiseconds, frame number from the integer frame index.
- Frame: room radial gradient `cx 50% cy 38% r 75%`, stops `#3a4150` -> `#0b0d12`;
  caption DM Sans 34 `#8b949e` with the original text at x 96, baseline 1010 (NSH `Text`
  top 984, lineHeight 34).

FFrames reference frames are in `demos/svg-in-3d/reference/` (0, 60, 120, 180, 239).
The port's final stills under `demos/svg-in-3d/supermotion/out/` were inspected against all
five lossless references. SSIM against the lossless FFrames PNGs: frame 0 0.962, frame 60
0.967, frame 120 0.964, frame 180 0.975, frame 239 0.961. Monitor geometry, camera,
logo/cube placement, UI layout, room gradient, caption and arrow rows are in the same
places; the remaining differences are the ones listed below.

## Differences vs FFrames (picture and work, both directions)

- **Environment softboxes.** FFrames uses its analytical `Environment::studio()`;
  Super Motion uses its built-in `"studio"` preset (baked studio softboxes with
  roughness-convolved IBL and its own softbox layout/intensities). The metal bezel,
  stand and cube reflect slightly different softbox shapes and energy; both do IBL, this
  is an engine approximation rather than missing work.
- **SVG text ligature shaping.** FFrames renders the four JetBrains Mono rows with SVG
  shaping that applies JetBrains Mono's `->` ligature and draws a single arrow spanning
  two cells. Super Motion's nsh SVG rasterizer (`svgTexture`) does not apply that ligature
  (and collapses repeated spaces in SVG text). To match the rendered picture, the port
  draws the rows as prefix, a Unicode arrow in a `scale(2, 1)` text transform over the
  two-cell `->` position, and suffix; positions and widths now match the FFrames rows
  within about 1 px. The original source strings remain `svg  -> 3D`, `3D   -> svg`,
  `svg  -> 3D`, `3D   -> frame`; this is a rasterizer workaround, not the same shaping
  mechanism, and the arrow shaft is horizontally scaled rather than a true ligature.
- **SVG text rasterisation and font widths.** The logo and UI SVG are rasterized by nsh's
  SVG rasterizer into 8-bit sRGB textures instead of Skia SVG DOM rendering; font
  advances/kerning and glyph AA differ slightly. The caption and 2D text are NSH `<Text>`
  (DM Sans / JetBrains Mono) and caption ink matches FFrames' box; SVG shapes and text
  inside `svgTexture` still use Super Motion's rasteriser so glyph AA differs slightly.
  UI strings such as `ctx.render_svgr` and the timer are close but not pixel-identical for
  the same reason.
- **Shadow fit / clipping.** The original's shadow on the floor is cut off by its shadow
  bounds, while this port shows the whole shadow: FFrames auto-fits its shadow map to the
  scene and its fit/far plane clips part of the monitor's cast shadow on the floor, whereas
  Super Motion uses an explicit `shadowBounds={1.4}` around the caster so the full shadow is
  drawn (it extends further/fully on the floor than FFrames' clipped result) and uses its
  own PCF/softness filter. This is a fidelity difference (Super Motion draws more shadow
  than FFrames' clipped shadow) rather than less shadow work; the shadow map size 2048 and
  softness 1.5 are matched.
- **Neck caps.** The neck is a capped 24-segment frustum with the same bottom/top radii,
  height and position as FFrames' `Geometry::cylinder(0.05, 0.06, 0.62, 24)`; its caps are
  present in the mesh and hidden inside the body/base as in FFrames. Winding/UV layout of
  Super Motion's frustum primitive differs from FFrames' cylinder builder (no material
  map uses them here).
- **Nested render and SVG caching.** Both tools rasterize logo SVG -> 480x480 cube 3D ->
  1280x800 UI SVG -> 1920x1080 monitor 3D -> frame. Super Motion caches the constant logo
  SVG texture (FFrames also renders the static logo once per its own comment) and
  re-rasterizes the changing UI SVG and re-renders the 480x480 embedded cube scene every
  frame; the nested scene is a real second 3D render in both. The UI/logo textures are
  8-bit sRGB RGBA in Super Motion (quantisation and filtering through its texture path),
  and the room gradient is an SVG data URI rasterized by nsh, with its own gradient AA.
- **Work balance.** No scene level, object or light was dropped: both do one 1920x1080 3D
  render, one 480x480 3D render, one 1280x800 SVG rasterisation and one 256x256 logo SVG
  per frame (logo cached after the first frame), with MSAA 4, shadows 2048 and Neutral
  tone mapping. The caption is now an NSH text draw rather than text inside FFrames'
  frame SVG, and the room gradient is a data-URI image; this is a small 2D-pipeline
  difference in either tool's favour depending on how each caches the image/text.

## Checks

- `tools/supermotion/demos.sh` argument validation, relative output path, track flags and
  asset copy were tested with a stub binary; the svg-in-3d asset copy matches
  `demos/svg-in-3d/assets` (2 TTF files).
- `supermotion check nsh.tsx`: 0 errors, 0 warnings.
- Final stills compared with lossless `demos/svg-in-3d/reference/` at 0, 60, 120, 180,
  239: SSIM 0.962 / 0.967 / 0.964 / 0.975 / 0.961; rows, caption, neck, UI and shadow
  inspected. Remaining differences are the engine items listed above (environment
  softboxes, FFrames shadow far-plane clipping, SVG text rasterisation/arrow workaround,
  caption AA).
