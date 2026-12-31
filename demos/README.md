# Demos

The scenes in `scenes/` are small and exact. These are real pieces, for 3D, shaders and sound.

| Demo | Size | Frames | What it tests | Original |
|---|---|---:|---|---|
| arm | 1920x1080, 60 fps | 2216 | Jointed robot arm, shadows, bloom, particles, extruded letters, 18 sound tracks | `examples/arm` in FFrames |
| svg-in-3d | 1920x1080, 30 fps | 240 | Vector artwork on surfaces in a 3D scene | `examples/svg-in-3d` in FFrames |
| neon-triangle | 1920x1080, 60 fps | 360 | A full-frame fragment shader with a blurred title | `examples/neon-triangle` in FFrames |

All three were first made for FFrames by its authors and are used under its MIT licence. FFrames renders its own unmodified source. The other tools render ports, so FFrames sets the picture and the others follow it.

## Rules
- Everything in `METHODOLOGY.md` and `WORKING.md` applies, with one cold run and 3 measured runs.
- Same frames, size, sound and encoder settings: x264, CRF 18, preset medium, yuv420p, AAC.
- Remotion and HyperFrames have no 3D engine of their own. Both officially support three.js, so both use the same three.js scene in `demos/<name>/three/`, each driven the way its own documentation recommends.
- 3D engines light and filter differently. A port must have the same objects, geometry detail, motion, camera, light count, shadow map size, antialiasing samples and post effects. It does not have to match pixel for pixel. SSIM is published, and visible differences are listed.
- A port must not do less work than the original to be faster, or more work to look slower. Differences in work are listed in the demo's NOTES.md, whichever tool they favour.
- An asset without a clear licence is not used.
