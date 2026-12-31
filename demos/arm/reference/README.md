# arm reference frames

Original FFrames `examples/arm` frames (1920x1080 RGBA PNG), rendered with
`fframes 1.5.1-rc.54` from the unmodified scene source at commit
`a97d5803c4`. The binary is the original `arm` example built by
`demos/arm/fframes/setup.sh` (the only source patch is encoder settings for video
output, which does not affect PNG frames).

Frames: 0, 120, 600, 850, 960, 1500, 1800, 2100, 2215, saved as
`<frame>.png` in this folder.

From the repository root, with the original binary already built by
`demos/arm/fframes/setup.sh`:

```sh
demos/arm/fframes/build/target/release/arm frame 0 120 600 850 960 1500 1800 2100 2215 -o demos/arm/reference
```

Frames were inspected as a contact sheet; frame 0 is the opening black frame,
frame 120 is the dark boot shot, and the remaining frames show the lit lab and
animation through the final title frame.
