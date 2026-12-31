# arm: Super Motion 0.2.3 port notes

## Source and assets

The original is FFrames `examples/arm` at `a97d5803c4` (MIT; a copy is in
`demos/arm/fframes/examples/arm`, and FFrames renders its own unmodified source). This port
lives in `demos/arm/supermotion/`: `nsh.tsx` (scene, lights, 3D/2D layers, audio),
`arm-model.tsx` (robot arm geometry and materials), `lab.tsx` (lab geometry and floor),
`story.ts` (the story timeline, IK keys, fall simulation, cameras, focus, lights, HUD data
and particle lists), `math3d.ts` (vector/quaternion/IK maths), `hud.tsx` (console, marker
and fades), `letter-contours.ts` (pre-extracted contours for the letter pieces and arm
markings), `stencils.ts` (pre-extracted floor-stencil glyph shapes) and `nsh.json`.

Assets are in `demos/arm/assets` and are listed in `demos/ASSETS.md`:
- fonts from `examples/arm/media`: `IBMPlexMono-Regular.ttf`, `IBMPlexMono-SemiBold.ttf`,
  `Inter_18pt-ExtraBold.ttf` (SIL OFL 1.1);
- the 18 WAV files are the output of the original `examples/arm/src/bin/soundtrack.rs`
  (`arm-soundtrack`) at `a97d5803c4`, MIT;
- the procedural textures are exact output written with the original generator at
  `a97d5803c4`: `floor-color.png` and `floor-normal.png` 1024x1024,
  `floor-ao-rough.png` 512x512, `hazard.png` 64x64, `grid.png` 512x512,
  `screen.png` 256x160;
- `lab-studio.hdr` is a 1024x512 equirectangular Radiance HDR generated from the lab's
  FFrames `Environment::Studio` parameters (sky, horizon, ground and the four softboxes),
  MIT.

`tools/supermotion/demos.sh arm <default|tuned|tuned-any-encoder> <output.mp4>` copies
`demos/arm/assets` into `demos/arm/supermotion/assets` before every render (the bundler
refuses files outside the project), then runs `supermotion render nsh.tsx --composition arm
-o <absolute output>` from `demos/arm/supermotion`. `default` uses only the encoder flags
(H.264, CRF 18, preset medium, yuv420p, `--encoder ffmpeg --hardware software`); `tuned`
adds `--renderer gpu` when `supermotion doctor --json` reports the GPU check `ok` (else
`cpu`), plus optional `SUPERMOTION_RENDERER`, `SUPERMOTION_CONCURRENCY`,
`SUPERMOTION_SEGMENTS`; `tuned-any-encoder` is the tuned command with `--hardware auto`
and `--preset ultrafast` (overridable by `SUPERMOTION_ANY_HARDWARE` and
`SUPERMOTION_ANY_PRESET`). The script exports `FFMPEG`/`FFPROBE` when
`tools/supermotion/ffmpeg/bin` exists and prints only
`harness-metric: render_s=<wall time>`. Super Motion is the ready-made 0.2.3 build and
reads TSX directly: there is no compile step and no compile metric. `SUPERMOTION_DEMO_FRAMES`
is an optional frame range for short local checks.

## Super Motion APIs used and why

The composition uses `mount`, `Composition`, `AbsoluteFill`, `useCurrentFrame`,
`loadFontFile`, `Scene3D`, `Light`, `Group3D`, `Mesh`, `CustomMesh3D`, `Extrude3D`,
`Tube3D`, `Ring3D`, `Reflector3D`, `Points3D`, `Audio`,
`composeMatrix`, `projectToScreen`, `pixelSize` and types from `supermotion`, and
`Text`/`View` from `nsh` for the 2D overlay.

- `Scene3D` takes reactive props/functions so the camera, background, light levels, focus,
  motion blur, particles and joint transforms are evaluated on the current frame. It holds
  `shadows`, `antialias={2}`, `toneMapping="neutral"`, `exposure={0.92}`, `fog` exp2
  density 0.045, `bloom` and `dof` with the values below.
- `Light` provides the five-light rig: key directional (shadow map 3072), fill directional,
  hemisphere, eye spot and base-ring point light. Only the key light casts shadows
  (`shadowBounds={4.0625}`, softness 3.5, strength 0.95, matching FFrames' AABB fit for the
  map size/softness/strength).
- `Group3D` is the joint hierarchy and gas-spring transform; `Mesh` primitives and
  `instances` cover repeated geometry (bolts, fins, bins, racks, planks, paint strips);
  `CustomMesh3D` covers geometry ported from FFrames' own mesh builders (column lathe with
  sharp-profile split, partial-sphere eye glass, beam cones, floor, hazard border, grid);
  `Extrude3D` makes the side plates, warning signs, markings, floor stencils and letter
  pieces;
  `Tube3D` makes the cables and finger hoses; `Ring3D` makes the painted ring and iris;
  `Points3D` draws dust and sparks with additive blending.
- `Reflector3D` is the only planar floor reflection mechanism available; Super Motion's
  `Material3D` has no per-material `envIntensity` or `reflection` field (see differences).
- `Audio` places the three stereo beds and the 41 story cues; `loadFontFile` registers the
  IBM Plex Mono faces for the HUD and Inter ExtraBold for 3D text.
- `projectToScreen`/`pixelSize` locate and size the orange tracking bracket with the same
  camera that renders the frame; `Text`/`View` draw the HUD, log typing/cursor, caption
  rule and black fades.

No geometry, IK, keyframe, fall simulation, particle list or audio list is baked into a
compiled binary: all of it is TypeScript evaluated per frame by Super Motion.

## Parity with FFrames

- 1920x1080, 60 fps, 2216 frames (FFrames duration `beats.end + 0.6`, rounded to frames),
  with audio: 44 clips (3 beds + 41 event cues).
- Scene content: the full lab (60x60 floor with colour/normal/AO-roughness maps, hazard
  border, 24 reach dashes, ring, stencils R-07/OUTPUT/PARTS/KEEP CLEAR, tray outline,
  calibration grid, two walls with seams and emissive strips, two benches with emissive
  screen textures, shelves with planks/posts and instanced coloured bins, letter rack),
  the six-axis robot arm (base plate, bolts, column, ribs, ring, drag chain, junction box,
  motor housings/fins/bolts, J1-J6 links and side plates, warning signs, FFRAMES/07
  lettering, conduits, gripper fingers, camera eye/lens/iris/lid/beam, gas spring) and the
  seven letter pieces spelling `fframes`, all using the FFrames dimensions, positions,
  materials, colours, roughness/metalness/clearcoat/emissive values and transforms.
- Motion: same 110-key joint track and easing functions, the same idle sinusoids, analytic
  six-axis IK, the same grasping/carrying/placing phases, 480 Hz fall simulation with
  impact events and settling, same letter-was-carried/placed state logic, same blink/lid
  and expression formulas, same log line timings and text typing/cursor behaviour.
- Camera: same shot cuts (hello, work orbit, low word shot, show-off/throw with impact
  shake, guilty eye close-up, recovery, final orbit and bow), same positions/targets/FOVs,
  same five-sample lagged eye/tip targets and shake formula; Super Motion keeps its default
  near/far (FFrames uses its own defaults).
- Lighting: five lights in both (key directional, fill directional, hemisphere, eye spot
  angle 17 penumbra 0.55, ring point with distance 1.6); key shadow map 3072, softness
  3.5, strength 0.95; fill and the two local lights do not cast shadows. Hemisphere uses
  `(level + 0.25) / PI` as the `/PI` adaptation of FFrames' `level + 0.25`.
- Rendering/post: `antialias={2}`, `toneMapping="neutral"`, `exposure={0.92}`, exp2 fog
  density 0.045 with the background colour interpolated `#0c1220` to `#bfc3c7` by light
  level; `bloom={{ threshold: 1.2, intensity: 0.4, radius: 0.025 }}`;
  `dof` maps FFrames' per-shot focus distance and blur-pixel radius (5, 8, 12, 5, 14, 9,
  4, 6 px) to `focusDistance`, `aperture = blur / maxBlur` and
  `maxBlur = min(1.6 * blur, 40) / 1080`; `motionBlur` is
  `{ samples: 3, shutterAngle: 180 }` only while `SHOW_OFF_T <= t < REACTION_T`,
  matching FFrames' 3-sample `render_motion_blur(3, ...)` over a 180-degree shutter
  (`SHUTTER = 0.5` frame; the port uses FFrames' half-open window). At frame 850
  (inside the window) the rendered frame differs from `motionBlur={null}` on the moving
  parts, while frame 600 (outside) is identical.
- Eye beam: 16 nested cones x 16 rings x 32 segments with FFrames' profile (lamp-ish narrow
  end to the 0.8-radius 2.6-long end), vertex colour fade
  `(1 - along)^1.6 * smoothstep(0, 0.06, along) / 16` applied in linear light (encoded to
  sRGB for Super Motion's colour parser so its decode returns the linear fade), multiplied
  by the material colour `EYE_LIGHT * eye * lid * beam * 0.05`, unlit and additive with no
  fog, back faces discarded (double-sided off) and depth write off. The 16 shells accumulate
  additively so the cone is soft at its edges and fades out at its far end, as in FFrames.
- Audio tracks and events match FFrames: `music.wav` -4 dB, `room.wav` -18 dB with
  `fadeIn={30}` frames (0.5 s), `servos.wav` -11 dB, each trimmed to the film duration,
  and the 41 event cues with FFrames' file names and dB gains; every track also gets
  FFrames' +6.5 dB master gain (`dbToVolume(db) = 10^((db + 6.5)/20)`).
- HUD: same strings, IBM Plex Mono Regular/SemiBold, sizes, tracking, colours, log
  tail/typing/cursor/fades, placed counter, tracking bracket geometry and labels, caption
  text/rule/fade and black fades.

FFrames reference frames are in `demos/arm/reference/` (0, 120, 600, 850, 960, 1500,
1800, 2100, 2215). The final source was compared with all nine lossless FFrames reference
PNGs by eye and SSIM (ffmpeg ssim on the lossless PNGs): frame 0 1.000 (black), 120
0.9645, 600 0.9439, 850 0.9504, 960 0.9419, 1500 0.9533, 1800 0.9587, 2100 0.9567,
2215 0.9981. The R-07 floor stencil, panel FFRAMES lettering, 07, warning signs,
dropped-letter marker, HUD/log, all seven letters (including the solid beveled f/r
terminals and e/s counters) and the soft 16-shell eye beam at frame 120 were inspected
against the references at native scale; shapes, positions and timing line up closely.
Remaining differences are the items below.

## Differences vs FFrames (picture and work, both directions)

- **Environment / custom HDR studio map.** FFrames evaluates `Environment::Studio`
  analytically from its sky/horizon/ground colours and four softboxes. Super Motion loads
  `assets/lab-studio.hdr`, a 1024x512 Radiance HDR approximation generated from those
  parameters, and filters it with its own SH diffuse projection and roughness-convolved mip
  chain. The softbox shapes, HDR range/quantisation and reflection filtering are therefore
  approximations; highlights on the polished arm, chrome, eye glass and floor differ
  slightly. Both render environment lighting; neither is doing less IBL work.
- **Floor reflection and per-material environment intensity.** FFrames sets
  `scene.reflector = Reflector::floor()` and gives the floor material
  `reflection(0.85)` and `env_intensity(0.9)`; its reflection is blurred by the floor's
  roughness map and the material has its own environment intensity. Super Motion 0.2.3's
  `Material3D` has no per-material `envIntensity` or `reflection` field (the scene-level
  `envIntensity` is `0.6 * max(level, 0.04)` and applies to the whole scene). The port
  therefore uses the textured PBR floor plus a separate `Reflector3D` planar mirror quad
  (60x60 at y = 0.0008, `fresnel={0}`, `reflectivity={0.04}`, `roughness={0.38}` in
  `lab.tsx`; these values are empirically tuned to the references). `Reflector3D` renders
  its own full-viewport linear HDR
  reflection snapshot, uses a box-filtered mip chain sampled at `roughness * (mips - 1)`
  with one uniform roughness for the whole floor, and composites the reflection after
  opaque geometry. FFrames' roughness-map-modulated blur (seams/scuffs blur more), Fresnel
  and material reflection weight are not reproduced exactly. Super Motion's `Material3D`
  has no per-material environment intensity either, so FFrames' floor `env_intensity(0.9)`
  and eye-glass `env_intensity(1.6)` cannot be set in 0.2.3; the scene-level `envIntensity`
  schedule is the only environment-intensity control. Work: both render a second mirrored
  scene pass per frame; Super Motion adds the mip chain and has no per-material reflection
  strength, so this is both a work/fidelity difference and a visible floor difference, not
  a simplification of the floor mesh/maps.
- **Hemisphere light normalisation.** FFrames uses `Light::hemisphere` intensity
  `level + 0.25`; Super Motion's hemisphere light is normalised by `1/PI`, so the port
  passes `(level + 0.25) / PI` to keep the same effective diffuse light.
- **Albedo/texture filtering.** The PNGs are loaded through Super Motion's image decoder and
  default sampler (linear filtering, mipmaps, max anisotropy 8 per its texture docs, UV
  repeat transforms), whereas FFrames uses in-memory `Texture::from_fn` data and its own
  GPU sampler/mip settings. Albedo, normal and AO/roughness maps are 8-bit PNGs here, and
  grazing-angle floor filtering/moire differs from FFrames. The asset files themselves are
  the exact current original-generator outputs (1024 colour/normal, 512 AO-roughness, 64
  hazard, 512 grid, 256x160 screen), not earlier reduced-size copies.
- **Primitive tessellation.** FFrames passes explicit segment counts for many primitives
  (for example `rounded_box(..., 2)`, `torus(radius, 0.008, 6, 40)` cooling fins, cylinders
  with explicit segments, spheres with explicit segments). Super Motion's `Mesh` primitives
  `roundedBox`, `torus`, `sphere` and `cylinder` do not take those segment arguments and
  use fixed internal tessellations; the port uses `frustum`, `Tube3D` and `CustomMesh3D`
  where segment counts matter (column 96 segments, J1 turret frustum 96 segments with
  0.345/0.34 radii, other cylinders 48/32/24/16/12/6 segments where passed, partial eye
  sphere 32x12, beam 16 cones x 32 segments, tubes 14/12/8 radial segments). Silhouettes
  and vertex/triangle counts therefore differ slightly; shading is the same PBR material
  recipe.
- **Extruded lettering, markings and stencils.** Letter pieces keep FFrames' total depth
  and bevel (depth 0.076 + 2 x 0.012 bevel = 0.1, 2 bevel segments, z shift -0.038); all
  six glyphs (`f`, `r`, `a`, `m`, `e`, `s`) in `letter-contours.ts` (`CLEAN_CONTOURS`)
  come from FFrames' own flattened Inter 18pt ExtraBold `Geometry::text_shapes` (quad 8 /
  cubic 12 steps), then a NonZero union (the font uses overlapping-contour glyphs and
  self-intersecting outlines for f, e, m, s) and an inward offset by the bevel (0.012,
  miter join, generated offline with i_overlay; the same pipeline produces
  `PANEL_LETTERS` for `FFRAMES` and `J1_DIGITS` for `07` at bevel 0.0012). The resolved
  contours are simple loops with no self-crossings, so `Extrude3D` renders clean caps and
  bevel walls. They are extruded with FFrames' depth/bevel/z offsets and transforms
  (panel labels at z 0 on both sides, `07` at (-0.30, 0.18, -0.03)). The floor stencils
  (`R-07`, `OUTPUT`, `PARTS`, `KEEP CLEAR`) use `stencils.ts` extracted from FFrames'
  `Geometry::text_shapes`, merged at pen origins and centred on each string's bounds,
  extruded per FFrames shape at depth 0.002 and placed at FFrames' exact positions
  (`R-07` at (1.15, 0.003, -0.75) yaw -30, `OUTPUT` (1.95, 0.003, 1.95), `PARTS`
  (2.1, 0.003, -1.85), `KEEP CLEAR` (0, 0.003, 2.6)). Side plates use `Extrude3D` over
  miter-inset hull contours, depth `thickness - 2*bevel`, `bevelSegments={3}`; warning
  signs use `Extrude3D`, a rounded-box bar and a 12-segment dot.
- **Super Motion 0.2.3 Extrude3D fill/bevel behaviour (engine workaround).** Super
  Motion's `Extrude3D` triangulates its caps with an even-odd fill rule and expands the
  outline outward by `bevelSize`; FFrames fills text with a nonzero rule and insets its
  caps inward by the bevel. Feeding overlapping or self-intersecting FFrames font
  contours (or FFrames' own miter-folded pre-inset contours at sharp terminals) to
  `Extrude3D` makes the even-odd triangulator cut holes where contours overlap or fold,
  which showed as missing letter wings and bright gaps. Minimal case: two overlapping
  squares passed as two contours to one `Extrude3D` leave the overlap as a hole instead
  of a union; a single self-intersecting figure-eight contour gets a hole in its
  winding-2 lobe. The scene works around this without engine changes by pre-unioning
  glyphs with NonZero and using simple miter-offset inset contours; the bevel corners are
  therefore clean/rounded rather than FFrames' miter-limited deep cut at sharp terminals.
  This is an engine behaviour difference in cap filling/bevel direction, not dropped
  lettering work. Stencils use zero bevel and simple per-shape loops, and were checked
  against the reference renders.
- **Bloom mapping.** FFrames uses UnrealBloom `strength 0.4, radius 0.45, threshold 1.2`.
  Super Motion's `bloom.radius` is a fraction of viewport height
  (`radius_px = radius * height`, Gaussian `exp(-4.5 x^2)` kernel with up to 16-texel
  reach, bright-pass soft knee `max(threshold * 0.25, 1e-4)`, extra mip levels above 16
  px). The port sets `radius: 0.025` (27 px at 1080p, halved once) to approximate FFrames'
  UnrealBloom radius 0.45; mip weighting, knee and halo falloff still differ slightly.
- **Depth of field.** FFrames focuses with a golden-angle spiral gather with occlusion
  weights. Super Motion's default `dof` is a 32-tap golden-angle spiral with bilateral
  depth-aware weights and a half-resolution path when the blur is large; the port maps
  FFrames' blur-pixel radius to `aperture`/`maxBlur` as described above (cap at 1.6x
  blur, max 40 px). Blur amount is close, but bokeh pattern, sample count and edge
  occlusion/ghosting differ.
- **Motion blur.** Both use 3 centred samples across a 180-degree shutter only in the
  show-off/throw window (`SHOW_OFF_T <= t < REACTION_T`, half-open as in FFrames). FFrames
  calls `render_motion_blur(3, ...)` with the same centred offsets `(i+0.5)/3 - 0.5`;
  Super Motion's `motionBlur` accumulates pre-tonemap linear HDR radiance over sub-frames
  before bloom, tone mapping and post. Sample count, offsets, shutter angle and window
  match; the remaining difference is the engine's accumulation/tone-mapping order.
- **Spark blur.** Dust and sparks are held in `computed`, which lets the animation run on
  several threads. Super Motion does not update a `computed` for each motion blur sample, so
  the sparks are blurred less in 47 of the 2216 frames (924-970). The other frames match the
  version without `computed` exactly.
- **Particles.** Dust and sparks use the same seeded formulas, counts (up to 4000 dust
  candidates culled by the eye beam cone, 8-dot spark trails at 1.5/FPS), sizes, colours
  and additive blending, built as `Points3D` soft circular discs (billboard quads sorted
  back-to-front, depth-tested). FFrames draws the same `Particle` lists with its own
  particle sprite profile/pass (with its own DoF gather). Dot profile, edge softness and
  DoF/bloom response differ slightly; particle count and trail detail are matched, with
  Super Motion doing a per-frame sort of the billboard cloud.
- **Audio timing, gain, limiter and sample rate.** FFrames places cues at exact
  `Second(t)` times and mixes at its own rate; Super Motion starts each cue at
  `from={Math.max(0, Math.round(s.t * FPS))}` (quantised to 1/60 s, at most half a frame
  off), beds from frame 0, `fadeIn={30}` frames = 0.5 s, and trims beds with
  `trimEnd={STORY.duration}`. FFrames' `main.rs` applies `master_gain_db: 6.5` and a
  limiter with ceiling -1.3 dBFS; the port applies the same +6.5 dB master gain to every
  track (beds and cues). FFrames' -1.3 dBFS limiter is not available as a setting in Super
  Motion 0.2.3; Super Motion's mixer applies its own stereo-linked master limiter with a
  -1.0 dBFS ceiling (attack 5 ms, release 80 ms) plus ~5 ms declick fades at clip edges.
  `supermotion audio analyze nsh.tsx` on the final mix reports integrated -14.35 LUFS,
  loudness range 6.05 LU, sample peak -1.0 dBFS, true peak -0.27 dBTP and 0 clipped
  samples (the built-in limiter holds the peak at its -1.0 dBFS ceiling; nothing clips in
  the sample domain). FFrames' arm output reports AAC stereo at 44.1 kHz in
  `demos/arm/fframes/NOTES.md` (from 48 kHz source WAVs); Super Motion resamples its mix
  to 48 kHz (`aformat=sample_rates=48000`) and writes AAC LC at its default 192 kb/s,
  which is the sample-rate difference to expect.
- **HUD.** FFrames draws the overlay as SVG text/paths with Skia; the port uses NSH
  `Text`/`View` with the same copy, fonts, sizes, tracking, colours, opacity and state
  logic, using measured top offsets instead of SVG baselines and NSH borders for the
  bracket. Glyph rasterisation, kerning/subpixel AA and border joins differ marginally.
  The tracking bracket projects the dropped letter's AABB centre with the same camera and
  maps its pixel size to the same bracket/label layout; it hides only when the letter is
  not dropped/lost or the projection fails, with no extra pixel-size or screen-edge
  culling (matching FFrames' shown/project checks).

## Checks

- `tools/supermotion/demos.sh` argument validation (0/1/2/bad demo/bad track), relative
  output path resolution from another working directory, track flag selection and asset
  copying (including `lab-studio.hdr`) were tested with a stub binary; the arm asset copy
  matches `demos/arm/assets` (28 files including all WAVs, PNGs, TTFs and the HDR).
- `supermotion check nsh.tsx` reports 0 errors and 252 `MOTION_W012` warnings for the
  typed log lines that change faster than the readability threshold by design.
- `supermotion audio analyze nsh.tsx` (final mix): -14.35 LUFS integrated, -1.0 dBFS
  sample peak, -0.27 dBTP true peak, 0 clipped samples.
- Stills at all nine reference frames (0, 120, 600, 850, 960, 1500, 1800, 2100, 2215)
  were rendered from the final source and compared with the lossless FFrames stills
  (SSIM listed above); R-07, panel lettering, 07, floor stencils, HUD, marker, all seven
  letter pieces (solid beveled f/r wings, e/s counters) and the soft 16-cone eye beam were
  inspected at native scale against the references. A full 2216-frame arm render was not
  run locally (the harness metric comes from the benchmark's own run);
  `tools/supermotion/demos.sh` was exercised with a stub binary and short local renders
  of the arm and svg-in-3d default tracks, plus the neon-triangle short renders noted in
  its NOTES.
