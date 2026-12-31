# neon-triangle reference frames

Original FFrames `examples/neon-triangle` frames (1920x1080 RGBA PNG), rendered
with `fframes 1.5.1-rc.54` from the unmodified scene source at commit
`a97d5803c4`. The binary is the original `neon_triangle_example_bin` example
built by `demos/neon-triangle/fframes/setup.sh` (the only source patch is
encoder settings for video output, which does not affect PNG frames).

Frames: 0, 45, 90, 180, 270, 359, saved as `<frame>.png` in this folder.

From the repository root, with the original binary already built by
`demos/neon-triangle/fframes/setup.sh`:

```sh
demos/neon-triangle/fframes/build/target/release/neon_triangle_example_bin frame 0 45 90 180 270 359 -o demos/neon-triangle/reference
```

Frames were inspected as a contact sheet; they show the rotating pink neon
triangle and `NEON TRIANGLE` title/footer across the full 0..359 range.
