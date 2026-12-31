# svg-in-3d — Remotion / shared three.js port

The scene is the shared module `../three/scene.js` rendered with @remotion/three
(`remotion render --codec=h264`, `--gl=angle-egl` on Linux via the project config).
The same four levels as FFrames are kept: logo SVG → cube (3D) → UI SVG → monitor
(3D) → frame. Geometry is FFrames' `rounded_box`/cylinder/plane tessellation, the
frame material is the same PBR metal/clearcoat (`clearcoatRoughness` set to
0.05, FFrames `Material` default verified in fframes_three_d 1.5.1-rc.54), the
studio environments are baked from FFrames' Studio gradients and softboxes, tone
mapping is Neutral, MSAA is requested (see below) and the shadow map is 2048.

Picture check against `../reference/` (FFrames PNGs at 1920x1080):
frame 0 0.968, 60 0.975, 120 0.968, 180 0.979, 239 0.968. The monitor
silhouette, room gradient corners and UI layout match within about 1 px (the
background corner pixels agree to the value); remaining error is the shadow
edge, the nested cube's shading and glyph rasterisation.

Differences vs FFrames and causes:
- **Antialiasing:** FFrames `Renderer::new` enables its documented 4x
  multisampling. three's `WebGLRenderer({antialias: true})` only requests an
  antialiased default framebuffer; the actual sample count is chosen by the
  WebGL implementation (commonly 4, not forced by three). The port sets
  `antialias: true` on both the main and 480x480 cube renderer and
  `hints.msaaSamples = 4` (used when a composer/sample target runs, not on this
  direct-render path); it does not query or force a 4-sample default framebuffer.
- **Shadow type:** three r188 removed `PCFSoftShadowMap` (it falls back to PCF
  with a warning), so `post.js` selects `PCFShadowMap` explicitly; shadow map
  size 2048 is applied to the main sun and the cube sun, with shadow radius 1.5
  (FFrames' default softness 1.5 texels) on both.
- **Cube light shadow:** FFrames' cube scene uses `Light::sun(...)`, and
  `Light::sun` creates a directional light with the default `Shadow` (map_size
  2048, softness 1.5) in fframes_three_d 1.5.1-rc.54; the original therefore
  does run a cube shadow pass, so the port keeps `castShadow = true` and a 2048
  shadow map on the cube light (not extra work).
- The floor is three's `ShadowMaterial` over the transparent canvas; FFrames
  draws a soft PCF shadow with strength 1 and map 2048. With the same light and
  caster bounds the shadow's filtered edge/coverage differs slightly (three's
  PCF filter versus FFrames' shadow-map filter). Same shadow work (2048 map, no
  simplification).
- The nested cube's blue faces and white logo border render slightly brighter
  and more saturated than FFrames', and its darker side faces show the inverted
  `ff` logo more clearly while FFrames' are darker. This comes from the
  environment/PMREM difference below, not different geometry or motion. The
  cube uses three's `BoxGeometry(1,1,1)` with the same per-face UV layout as
  FFrames' zero-radius rounded box; logo faces were checked against the refs.
- The UI and logo SVGs are drawn with Canvas2D primitives/text into textures
  (not parsed as SVG markup) by the same font faces at the same baseline
  coordinates and colours; Chromium's glyph rasteriser and SVG baseline kerning
  differ from Skia's by sub-pixels. Double spaces in the arrow rows are
  preserved and JetBrains Mono's `->` ligature is used.
- The nested cube render uses a second transparent WebGLRenderer at 480x480 and
  is composited into the UI card, as FFrames uses a second 480x480 renderer.
  Its clear is transparent like FFrames' default transparent background, so the
  card colour `#161b22` shows behind the cube.
- The room gradient is the frame's HTML background (CSS radial gradient, same
  two stops) and the caption is an SVG text overlay (same DM Sans 34 px at x=96,
  baseline 1010, `#8b949e`), as FFrames puts them in the frame SVG around the 3D
  image. The shared module exports `ROOM_BACKGROUND`, `CAPTION` and the caption
  coordinates so HyperFrames draws the identical HUD; the 3D layer itself is
  rendered with a transparent background.
- Environment: FFrames analytically filters its studio softboxes; the port bakes
  the same radiance into a 512x256 half-float equirectangular map and lets three's
  PMREM prefilter it. Same softboxes/colours, slightly different reflection
  roughness/energy in the metal bezel and cube.