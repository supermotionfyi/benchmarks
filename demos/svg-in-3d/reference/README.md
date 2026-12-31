# svg-in-3d reference frames

Original FFrames `examples/svg-in-3d` frames (1920x1080 RGBA PNG), rendered
with `fframes 1.5.1-rc.54` from the unmodified scene source at commit
`a97d5803c4`. The binary is the original `svg-in-3d` example built by
`demos/svg-in-3d/fframes/setup.sh` (the only source patch is encoder settings
for video output, which does not affect PNG frames).

Frames: 0, 60, 120, 180, 239, saved as `<frame>.png` in this folder.

From the repository root, with the original binary already built by
`demos/svg-in-3d/fframes/setup.sh`:

```sh
demos/svg-in-3d/fframes/build/target/release/svg-in-3d frame 0 60 120 180 239 -o demos/svg-in-3d/reference
```

Frames were inspected as a contact sheet; they show the monitor turning with
its nested screen UI and 3D cube/logo from frame 0 through frame 239.
