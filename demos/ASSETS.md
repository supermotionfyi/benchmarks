# Assets of the demos and their licences

Every file in `demos/<name>/assets` (`arm`, `svg-in-3d`, `neon-triangle`) is listed here with where it came from and under which
licence it is used. FFrames is <https://github.com/dmtrKovalenko/fframes>, MIT, copyright (c)
2025-2026 Dmitriy Kovalenko; its notice is in `LICENSE-FFRAMES` next to this file. The demo
ports in `demos/<name>/` are ports of its `examples/arm`, `examples/svg-in-3d` and
`examples/neon-triangle` at commit `a97d5803c4`, used under that licence.

## Fonts: SIL Open Font License 1.1

Byte-identical to the files in the `media/` folder of the FFrames example named. The copyright
line and licence are read from each font's own name table. The licence text is at the end of
this file.

| file | from | copyright (name table) |
|---|---|---|
| `arm/assets/IBMPlexMono-Regular.ttf`, `arm/assets/IBMPlexMono-SemiBold.ttf` | `examples/arm/media` | Copyright 2017 IBM Corp. All rights reserved. IBM Plex is a trademark of IBM Corp. |
| `arm/assets/Inter_18pt-ExtraBold.ttf` | `examples/arm/media` | Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter) |
| `svg-in-3d/assets/DMSans-Medium.ttf`, `neon-triangle/assets/DMSans-Medium.ttf` | `examples/svg-in-3d/media`, `examples/neon-triangle/media` | Copyright 2014-2017 Indian Type Foundry (info@indiantypefoundry.com) with Reserved Font Name 'Poppins'. Copyright 2019 Google LLC. |
| `svg-in-3d/assets/JetBrainsMono-Regular.ttf`, `neon-triangle/assets/JetBrainsMono-Regular.ttf` | `examples/svg-in-3d/media`, `examples/neon-triangle/media` | Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono). JetBrains Mono is a trademark of JetBrains s.r.o. |

## Sounds of `arm`: MIT, made by FFrames

The 18 WAV files are the output of `examples/arm/src/bin/soundtrack.rs` of FFrames at
`a97d5803c4`, the binary its README says to run once before the film (`arm-soundtrack`). The
code synthesises every sound from noise and oscillators at 48 kHz in stereo: the three beds
`music.wav`, `room.wav`, `servos.wav` run the length of the film, and the others are the
effects the story plays (`effect()` in `examples/arm/src/lib.rs`). Nothing is sampled from a
recording, so they carry FFrames' MIT licence: `blink.wav`, `boot.wav`, `clatter.wav`,
`curious.wav`, `grip.wav`, `happy.wav`, `lights.wav`, `music.wav`, `pat.wav`, `place.wav`,
`proud.wav`, `room.wav`, `scratch.wav`, `servos.wav`, `sigh.wav`, `tada.wav`, `uhoh.wav`,
`whoosh.wav`.

## Pictures of `arm`: MIT, made by FFrames

The PNG textures are the procedural textures of `examples/arm/src/lab.rs` and `effects.rs`
written to files with the original generator at `a97d5803c4`, so a tool without
`Texture::from_fn` can load them: `floor-color.png` and `floor-normal.png` are 1024x1024
(`floor_textures()`), `floor-ao-rough.png` is 512x512 (the same, its second output),
`hazard.png` is 64x64 (`hazard_texture()`), `grid.png` is 512x512 (`effects::grid_texture`)
and `screen.png` is 256x160 (`screen_texture()`). `lab-studio.hdr` is a 1024x512 equirectangular
Radiance HDR panorama of the lab's `Environment::Studio` (its sky, horizon, ground and four
softboxes from `lab.rs` and `environment.rs`), generated here because Super Motion loads custom
environment maps from image files; MIT, as above. FFrames' MIT licence covers all of them.

## Shader: MIT, from FFrames

`neon-triangle/assets/triangle.sksl` is `examples/neon-triangle/src/shaders/triangle.sksl` of
FFrames at `a97d5803c4`, unchanged (same SHA-256). MIT, as above.

## The 19 ports without stored media

These ports are made from FFrames' examples at commit `32a303c906d38e8688fc268ba843d9d7610f129a`. `media.tsv` lists every
file `fetch-media.sh` downloads from there, with its SHA-256. They are not stored here because
the licence of many of them is not stated.

Stored here:

| file | what it is |
|---|---|
| `beta/supermotion/assets/spectra.json`, `marketing/supermotion/assets/spectra.json` | Our own data: loudness per frequency and frame of the demo's sound, computed with FFrames' FFT settings. The program that made them is not in this repository. |
| `low-poly-art/supermotion/bars.ts` | Our own data: bar heights per frame, made the same way from `owl.mp3`. |
| `conference-splash-screen/supermotion/assets/metrics.json` | Our own data: letter widths read from the demo's fonts. |
| `pixel-memory/supermotion/assets/media/IndieFlower-Regular.ttf` | SIL Open Font License 1.1, text below. Copyright 2010 The Indie Flower Authors (kimberlygeswein.com). Not in FFrames' example. |

Drawings written as code (the owl title, birds, signature and logos in the `.ts` and `.tsx` files)
come from the source code of FFrames' examples, MIT.

Made by `derive-media.py` from the downloaded files:

| file | how |
|---|---|
| `audio-announce`: `audio.m4a` | sound copied out of `video.mp4` with ffmpeg, not encoded again |
| `audio-announce`, `tiktok`: `*.vtt.gz` | the subtitles, compressed |
| `beta`, `marketing`: `cues.json` | the subtitles as JSON |
| `beta`, `marketing`, `conference-splash-screen`: `data.json` | the pictures in one file |
| `lottie`: 16 `.json` files | simplified by `normalize-lottie.py` |
| `lottie`: `soundtrack.wav` | synthesised by `make-soundtrack.py`, a port of FFrames' `soundtrack.rs` |
| `low-poly-art`: `owl.svg`, `noise.ts` | polygons from `owl.rs`, and `white_noise.png` as text |
| `shader-mode`: `reference-audio.wav` | 31.1 s of silence; the original is missing from FFrames' repository |

## SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION AND CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to remain
under this license does not apply to any document created using the
Font Software.

TERMINATION
This license becomes null and void if any of the above conditions
are not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.