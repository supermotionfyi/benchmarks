# neon-triangle — Remotion / shared three.js port

The scene is the shared module `../three/scene.js` rendered with @remotion/three
(`remotion render --codec=h264`, `--gl=angle-egl` on Linux via the project config).
The picture is drawn as in FFrames: a 1920x1080 orthographic canvas, the SkSL
triangle shader re-expressed in GLSL on a 1100x1080 quad at x=820, and the same
DM Sans / JetBrains Mono text. It is not tone mapped, has no bloom, no depth of
field, no shadows and no MSAA, as in the original Skia frame.

Changes and differences vs FFrames:
- The uniform `uColor` is a `THREE.Vector4` of the sRGB channels of `#ff2bd6`
  (a `THREE.Color` would upload only 3 components to a vec4). Against the
  FFrames PNG references in `../reference/`, SSIM is 0.99998 at frame 0,
  0.987 at frame 45 and 0.985 at frames 90, 180, 270 and 359; bright-pixel
  bounding boxes agree to the pixel and the picture was checked by eye.
- The readout plane is centred so its canvas baseline sits at y=1000, matching
  the FFrames baseline (the earlier 16 px-high placement was fixed; readout
  glyph rows now land at y 982–1004 as in the references).
- FFrames draws the neon title with an SVG filter (two Gaussian blurs 5 px and
  18 px merged twice, tinted `#ff2bd6`, plus source text). The port draws the
  same passes with the 2D canvas `filter: blur()` into a texture. SVG feMerge
  composites its glow passes with filter alpha rules while the canvas draws four
  Gaussian fills source-over, so the halo profile differs slightly at low
  intensity (the residual SSIM gap); the text boxes and bright core match.
- Canvas text rendering uses the same font files (DM Sans Medium for the title
  and subtitle, JetBrains Mono Regular for the yaw/roll/frame readout) and the
  same baselines/sizes/letter spacing; glyph rasterisation is Chromium's rather
  than Skia's. There are no arrow rows in this demo. The readout rounds radians
  to degrees and pads to 3 digits with Rust's `{:03.0}` rule (halves to even).
- Same encoder settings as the other tools: H.264, CRF 18, preset medium,
  yuv420p, no audio.