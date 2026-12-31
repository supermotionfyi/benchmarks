# arm — Remotion / shared three.js port

The scene is the shared module `../three/scene.js` rendered with @remotion/three
(`remotion render --codec=h264`, `--gl=angle-egl` on Linux via the project config).
It reproduces the FFrames story in TypeScript: the same inverse kinematics, glyph
metrics, keyframe directions, fall simulation, camera cuts, light levels, HUD log
and audio track list. Geometry uses FFrames' primitive tessellations (rounded box,
lathe with sharp-corner normal split, parallel-transport tube, extruded contours
with 3-step bevel for plates and 2-step for text), the same 5 lights (key/fill/
hemisphere/eye spot/ring point), 3072 shadow map, requested MSAA, Neutral tone
mapping, exposure 0.92, bloom 0.4/0.45/1.2, per-shot depth of field, the mirrored
floor reflection and 3-sample shutter motion blur.

Export surface: `createScene(THREE,{width,height,fps,loadAsset})` returns
`{scene,camera,poseAt,hints,markerAt,hudAt,dispose}`; module exports also include
`FPS,WIDTH,HEIGHT,DURATION_FRAMES=2216,DURATION,duration,beats,log,
sounds[{t,name,gainDb,gain,fadeIn,...}],placedCount(t),markerAt(camera,t,w,h),
hudAt(t,camera,w,h)`. `sounds` has the three beds (`music -2.5 dB`, `room -11.5 dB`
with 0.5 s fade-in, `servos -4.5 dB` after the +6.5 dB master, etc.) and the 41
event cues with the film's +6.5 dB master gain folded into `gainDb`/`gain`.
Remotion plays all 44 tracks itself with `<Audio>`; HyperFrames uses the same list.

Picture check against `../reference/` (FFrames PNGs at 1920x1080):
frame 0 1.000, 120 0.934, 600 0.954, 850 0.963 (motion-blur swing), 960 0.957
(marker + sparks), 1500 0.940, 1800 0.969, 2100 0.969, 2215 0.995. Frames 120,
600, 850, 960, 1500, 1800, 2100 were compared visually against the references.

Differences vs FFrames and causes:
- **Textures**: the six PNG assets are loaded from the generator output with
  `flipY = false` so their row order matches FFrames' `from_fn` v-down convention
  and the world/box UVs (hazard diagonal direction, floor maps, grid and screen
  orientation). `anisotropy = 8` matches FFrames' built-in 8x anisotropic
  `sample_grad`, keeping grazing floor/hazard strips sharp; the floor normal map
  uses `normalScale.y = -1` (green channel sign checked against the references).
- **Planar floor reflection**: implemented to match `Reflector::floor()`: a
  mirrored virtual camera with an oblique near clip plane at y=0 (so the beam
  cone and anything below the floor cannot enter the mirror) renders the scene
  without the floor and particles into a half-resolution HDR target with a mip
  chain; the textured floor samples it with `textureLod` at
  `sqrt(roughness) * 5`, matching FFrames' mip level selection and roughness blur,
  and mixes it with environment radiance at strength 0.85 inside the PBR shader.
- **Motion blur**: active on `show_off <= t < reaction` (the same interval as
  `Show::motion_blur`), 3 samples at centered 180° shutter offsets
  (`(i+0.5)/3 - 0.5` times 0.5/60 s), averaged in linear HDR before bloom and
  tone mapping, with the mirrored floor reflection and depth of field applied per
  sample as in FFrames; no second DOF pass runs on the average.
- **Bloom**: a dedicated FFrames-style pass in `post.js` (half-resolution 2x2
  bright pass with the same soft-knee threshold and max-channel brightness,
  6-level halving mip chain, 3x3 tent upsampling with FFrames' `FACTORS` and
  radius weighting, additive full-resolution composite) rather than three's
  UnrealBloomPass.
- **Depth of field**: three's `BokehPass` is driven from FFrames' focus distance
  and blur-pixel radius. The helper converts `blur` (pixels at 1080 lines) to a
  UV `maxblur` using the render width, caps the far blur at `blur`, and sets the
  aperture from the aspect ratio and focus distance to approximate FFrames'
  `|1 - focus/depth|`. Its depth pass temporarily clears `scene.background` and
  hides particles so the depth buffer holds opaque geometry only. FFrames gathers
  a golden-angle spiral with occlusion weights; three's fixed 41-tap spiral has
  slightly different bokeh shape/ghosting.
- **Shadows**: three r188 removed `PCFSoftShadowMap`; `post.js` selects
  `PCFShadowMap` (five hardware-PCF taps in a Vogel disk) with the key light's
  radius set to 3.5 texels (FFrames softness), bias -0.0006, intensity 0.95, map
  size 3072 and a light-space fit of the same AABB. Kernel differences leave
  slightly different penumbra/contact darkness.
- **Environment**: the lab studio (sky/horizon/ground + 4 softboxes) is baked to
  a 512x256 half-float equirect and prefilted by three's PMREM; FFrames evaluates
  and bakes the studio itself.
- **Text/extrusion**: TrueType outlines are parsed from the same Inter 18pt
  ExtraBold file, quadratic segments flattened to 8 steps and bevels built as in
  FFrames; cap triangulation uses three's earcut instead of FFrames' scanline
  fill, so vertex order/count differs while the solid silhouette is the same.
- **HUD**: drawn as an SVG overlay in Remotion with the same text, font
  (IBM Plex Mono 400/600), sizes, tracking, colours, log typing/cursor/fades and
  marker projection from `hudAt`/`markerAt`; `white-space: pre` keeps doubled
  spaces. Chromium's SVG glyph rasterisation differs marginally from Skia's.
  Caption text is `BUILT WITH FFRAMES-3D`.
- **Audio**: Remotion mixes the 44 `<Audio>` tracks itself with FFrames' track
  gains and +6.5 dB master gain folded into the volumes, a 0.5 s equal-power
  room fade (`sin(pi/2 * t)`) and event starts quantised to 1/60 s (FFrames uses
  sample-accurate timestamps). **FFrames' lookahead brickwall limiter (ceiling
  -1.3 dBFS, 5 ms lookahead, 80 ms release) is not applied**, so loud overlaps
  clip: rendering the loudest second (frames 900–959, 15.0–16.0 s) gives an
  AAC-decoded peak of 1.1831 (1.46 dBFS) with 66 sample values above full scale
  out of 96,256 decoded samples. This is the main audio difference; the 18 WAV
  assets themselves are identical.
- **Antialiasing:** FFrames' renderer default is its documented 4x MSAA. The arm
  composer/motion targets use three's `samples: 4`; the canvas requests
  `antialias: true` (default-framebuffer sample count browser-chosen) and the
  Bokeh depth pass is single-sample.
- Ambient dust/sparks use additive round sprites with FFrames' sub-pixel energy
  conservation, falloff, opacity (`min(1, light)` for dust, `heat*(1-tail)` for
  sparks), seeded positions and colours.