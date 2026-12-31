# Super Motion 0.2.3: notes for the benchmark

Super Motion 0.2.3, commit `79060aac` of github.com/SuperNSH/supermotion, built from source by
`setup.sh`. Every flag below names the documentation page it comes from: `skill` is the guide
`supermotion skill` prints (`skills/supermotion/SKILL.md` in the source), `reference/<page>.md`
are its reference pages, and `render --help` is the command's own text. Positions and colours
marked "measured" were read off stills rendered here to check the picture; nothing was timed on
the development machine, and no speed claim below comes from it.

## Files

| file | what it is |
|---|---|
| `title.tsx` `cards.tsx` `effects.tsx` `footage.tsx` `long.tsx` | the five scenes; each registers one composition with its own name |
| `common.ts` | the formulas of `scenes/COMMON.md` (`clamp`, `ease`, sRGB channel mix) and `textTop` for baselines |
| `nsh.json` | the project file supermotion looks for beside the entry (`{"nsh": ">=0.9.0"}`, as `bench/scenes/nsh.json` in the source) |
| `supermotion.lock` | the versions: supermotion commit, Rust toolchain, rustup, ffmpeg build, each with a SHA-256 where one exists |
| `setup.sh` `render.sh` `clean.sh` `rebuild.sh` | see below |
| `sweep.json` | the speed settings the sweep on the benchmark machine tries, as environment variables for `render.sh` |

## Setup cost

`setup.sh` does, in order, from nothing on Ubuntu 24.04:

1. Installs the Linux build libraries through apt, each package checked with `dpkg-query` first so
   a machine that has some of them only gets the rest: supermotion's release-workflow list
   (`clang lld llvm libclang-dev pkg-config libfontconfig1-dev libfreetype-dev libgl-dev
   libegl-dev libgles-dev libwayland-dev libx11-dev libvulkan-dev libzstd-dev`) plus
   `build-essential ca-certificates curl git python3 xz-utils` and `mesa-vulkan-drivers`, whose
   software Vulkan adapter runs shader passes on a machine without a GPU.
2. Installs Rust `1.101.0` with rustup `1.29.4` into `.rustup` and `.cargo` of this folder (the
   toolchain supermotion's own release workflow builds with; both downloads checked by SHA-256).
   Nothing is installed globally.
3. Checks ffmpeg. supermotion refuses one older than 9.1 (nsh-media `MIN_FFMPEG`, an error), and
   Ubuntu 24.04 ships 6.1: the benchmark machine has 6.1.1. So setup.sh downloads the BtbN ffmpeg
   9.1 build that supermotion's CI installs, pinned in `supermotion.lock` and checked by SHA-256
   (a 65 MB download), and unpacks its three programs and licence into `./ffmpeg` (about 200 MB).
   `render.sh` points `FFMPEG` and `FFPROBE` at them. The download is part of setup.sh's time.
   With a 9.1 or newer on PATH nothing is downloaded.
4. Copies `assets/` from the repository into the folder (36 MB): the bundler refuses a file
   outside the project folder, through a symlink too ("a link in the app to a file outside it
   is refused"), so the scenes import `./assets/clip.mp4` and the like.
5. Fetches the source at the pinned commit into `build/src` (a shallow fetch of that one commit)
   and runs `cargo build --release --locked -p supermotion`: the build of `bench/README.md` with
   the `--locked` the README's "From source" uses. No compiler cache wrapper, no target folder
   outside `build/`: a clean build every time. The binary goes to `$SUPERMOTION_BIN`, or
   `bin/supermotion`, and `.built` records the commit; a second run stops there unless `--force`.

Folders that count towards disk space (sizes from a build on the development machine, for order
of magnitude; the table's figures are the coordinator's to take on the benchmark machine):

| folder | what it holds | size |
|---|---|---|
| `.rustup` | the Rust toolchain 1.101.0, minimal profile | about 0.45 GB |
| `.cargo` | the cargo registry: every crate of `Cargo.lock`, sources and build output | about 0.7 GB |
| `build/src` | the source checkout | 53 MB |
| `build/target` | the release build output, 2.6 GB of it build-script output (Skia, QuickJS) | 2.8 GB |
| `bin/supermotion` | the binary | 105 MB |
| `ffmpeg` | ffmpeg, ffprobe, ffplay, the licence: only when step 3 downloaded them | about 200 MB |
| `assets` | the copied benchmark assets | 36 MB |
| `.supermotion/cache` | empty unless a render used `--cache` | 0 |

A user of a released supermotion binary skips steps 1, 2 and 5 and keeps only the binary.

`rebuild.sh [scene]` is the one-line-change figure. A scene is TSX and is not compiled into the
binary: every render first bundles the entry to QuickJS bytecode and mounts it (README: "A render
compiles the TSX to QuickJS bytecode"). `rebuild.sh` changes one line of the scene (`fps={30}`
to `fps={31}`), times `supermotion compositions` (skill, "The Loop", step 3: bundles and mounts
and nothing else), then one frame of a render, and puts the line back. (`render --timings` has a
`bundle_ms` field, `bench/README.md` "Schema 3 metrics", but in 0.2.3 it reads a few nanoseconds
for these scenes, so the clock is used instead.)

## The tracks and where each flag comes from

All three run `supermotion render <scene>.tsx --composition <scene> -o <output>` from this
folder (`--composition`: `render --help`). The command is the one of skill "The Loop", step 7.

| flag | tracks | why, and the page |
|---|---|---|
| `--codec h264 --crf 18 --pixel-format yuv420p` | all | the benchmark's output. `render --help`; `reference/review.md` §3 "GPU Rendering, Output Formats & Codecs" (`--crf` default 18) |
| `--preset medium` | default, tuned | supermotion's default software preset for H.264 is veryfast (nsh-media `preset_or(Preset::VeryFast)`), so the benchmark's medium is named. `render --help`; review.md §3 |
| `--encoder ffmpeg --hardware software` | default, tuned | `--hardware` defaults to `auto`, which on Linux takes NVENC, VAAPI or QSV when ffmpeg has one (nsh-media `resolved_hardware`); `software` keeps libx264 on any machine. `render --help`; review.md §3 |
| `--renderer gpu` or `cpu` | tuned, tuned-any-encoder | review.md §3: "Always pass `--renderer gpu` when a GPU is available". `render.sh` passes `gpu` when `supermotion doctor --json` reports the GPU check `ok` (a hardware adapter; a software one is a warning: doctor.rs `gpu_check_from`), else `cpu`. `reference/review.md` §1; `reference/api.md` "Doctor" |
| `--concurrency N` | tuned, tuned-any-encoder | painter threads. `render --help`: "defaults by renderer and encoder (up to 4 on GPU, 12 for software video, ...)"; the code: 3/4 of the cores for software video, at most 4 on the GPU. `reference/review.md` §1 (`bench --concurrency`) |
| `--segments N\|auto` | tuned, tuned-any-encoder | several ffmpeg processes encoding at once, each with the same settings, joined by a stream copy. review.md §3 table; `render --help`. `--cache`, which would keep segments between renders, is never passed |
| `--hardware auto --preset ultrafast` | tuned-any-encoder | "A second tuned run may use any encoder": whatever hardware encoder the machine has, else x264 at the fastest preset. Same pages |

The speed switches are environment variables, so the sweep on the benchmark machine can set them
without editing anything: `SUPERMOTION_RENDERER` (cpu, gpu, auto), `SUPERMOTION_CONCURRENCY`
(painter threads), `SUPERMOTION_SEGMENTS` (off, auto or a number), and for tuned-any-encoder
`SUPERMOTION_ANY_HARDWARE` and `SUPERMOTION_ANY_PRESET`. Unset, `render.sh` uses gpu when doctor
finds one, supermotion's own painter count and no segments. `sweep.json` lists the eight to try
on 12 cores with an A100, which has no video encoder, so `--hardware auto` stays on software x264
there too.

## clean.sh

Removes what a render made from a scene or its assets: `.supermotion/cache` (downloaded media,
the segments of `render --cache`, saved bakes) through `supermotion cache clear`
(`reference/review.md` §4, "CLI font & cache helpers"), the same folders of `$SUPERMOTION_CACHE`
when it is set, and `out/`. It keeps the GPU shader cache in the user's cache folder
(`~/.cache/supermotion/skia` on Linux, `~/Library/Caches/supermotion/skia` on macOS): compiled
code, which the GPU painter fills as it goes. Without `--cache`, the renders of these scenes
write nothing to `.supermotion/` at all.

## How the scene files are drawn

Common to all five:

- `clamp` and `ease` are typed as in `scenes/COMMON.md`; colours are mixed per sRGB channel by
  hand (`mix` in `common.ts`), not with `interpolateColors` (`reference/api.md`), so no colour
  space is involved.
- Text is `fontFamily: "Inter"` with `fontWeight` 400, 600 or 700. The Inter inside nsh-render
  (`reference/review.md` §4, "Bundled OFL Fonts") is byte-identical to `assets/fonts`: the three
  files have the same SHA-256. So no `loadFont` call is needed, and kerning, zero letter spacing
  and the default figures are NSH's defaults.
- Baselines: NSH puts the first baseline of an Inter `<Text>` at `top + 0.96875 × fontSize`
  (its ascender, 2728/2816). Measured: the H of a 220 px text has its last ink row 212 px below
  the top, of a 34 px text 32 px. `textTop(baseline, size)` is `baseline − 0.96875 × size`.
- Centring and right alignment use the advance width: a `<Text>` as wide as the canvas with
  `textAlign: "center"` (nsh TextStyle `textAlign`); measured, the ink centre of "Hello from
  code" is at 962 with a 10 px left bearing on the H, and the clock's last digit ends at 1853
  for a right edge of 1856.
- `backgroundImage: "linear-gradient(135deg, #040711, #1E1B4B)"` follows CSS
  (`reference/api.md`, "Reactive styles": `backgroundImage` parses `linear-gradient(...)`).
  Measured: 0deg points up, 90deg right, and the corners get the end colours.
- A border is drawn inside the box (nsh ViewStyle `borderWidth`), so the card's "1 px inner
  border" is `borderWidth: 1`. As in CSS, a bordered box places its children from its padding
  edge; measured, so the card's children sit at 15 px to be 16 px from the card's outer edge.
- `opacity` on a `View` is one group: nsh-scene wraps a view with `opacity < 1` in one
  save-layer, so shadow, fill and children fade together. Measured with a child over a fill.
- `boxShadow: "0 14px 28px rgba(0,0,0,0.5)"` has its CSS meaning (nsh-scene: "CSS's blur radius
  is twice the standard deviation"). Measured: `0 0 40px` is a Gaussian of σ 20.
- Transforms are CSS strings about the centre (`transform: "rotate(12deg) scale(0.95)"`, as in
  `bench/scenes/simple.tsx`). Measured on the title's square at frames 0, 10 and 149.
- Positions and sizes keep their fractions (`left: 120 + column * 186.7 - 80`).
- Blur: NSH's `filter: "blur(Npx)"` (nsh ViewStyle `filter`) and `backdropFilter: "blur(Npx)"`
  ("CSS filters of what is behind the view") are Gaussians of standard deviation N. Measured:
  `blur(40px)` has its 16% point 40 px from the edge, `backdrop-filter: blur(24px)` 24 px. CSS
  uses σ = N/2, so the scene's "standard deviation 60 px" is `blur(60px)` here, not `blur(120px)`.
- `mixBlendMode: "screen"` (nsh ViewStyle; `<Layer blend>` of `reference/media-fx.md` §2 does
  the same) blends on gamma-encoded values. Measured: red over blue gives magenta.

### title

A `View` with `borderRadius: 36` at the centre (960, 360); `transform: rotate(f·1.2deg)
scale(0.6 + 0.4·ease(f/20))`; two centred `<Text>`s with `opacity` and `translateY`; the bar is a
`View` of width `600·clamp(f/149)`. Measured at frames 0, 10, 149: square 132 px at frame 0 and
220 px at frame 149, both centred at (960, 360); title ink at frame 10 shifted 20 px with the
colour of a 4/14 opacity over the background; bar 660 to 1259 at y 800 to 807.

### cards

60 `Card` components in order. Each is one `View` (radius 18, `#0F172A`, `borderWidth: 1`,
`borderColor: #334155`, the shadow, `opacity: ease((f − i/2)/18)` and the transform string),
with the circle, the number and the track as children. The number is `{String(Math.floor(f·2.4)
+ 17·i)}`, read in JSX so it changes per frame. The track is a `View` with `borderRadius: 3` and
`overflow: "hidden"`, so the fill inside it is clipped to its rounded shape with a square right
end. Measured at frame 60, card 0: border at x 34, circle 50.5 to 64.5, number baseline at
114.9 (card top 30.9 + 84), track 142.9 to 148.9, fill 55% wide; card 59 at (1806, 972) with the
number 1147. `supermotion check`: 0 errors.

### effects

The circles are `View`s with `borderRadius: 260`, `opacity: 0.7`, `filter: "blur(60px)"` and
`mixBlendMode: "screen"`. Measured at frame 0: circle 0, centred (1580, 540), has its 50% point
at x 1840, 260 px from the centre, and 16 at 1900, which is σ 60.

The glass panel is one `View`: `backdropFilter: "blur(24px)"`, `backgroundColor:
"rgba(255,255,255,0.1)"`, `borderWidth: 2`, `borderColor: "rgba(255,255,255,0.25)"`, radius 40.
`<Glass>` (`reference/media-fx.md` §2) was not used: it adds a specular rim the scene does not
have.

"Effects" is a `<Text>` with `backgroundClip: "text"`, `color: "transparent"` and the gradient as
its `backgroundImage` (`reference/api.md`, "Reactive styles": `backgroundClip: "text"` on a
`<Text>` paints its `backgroundImage` only inside its letters). NSH has no `backgroundSize`,
`backgroundPosition` or `background-repeat`, and the text box is the 1920 px canvas, while the
gradient starts at canvas x 0 and repeats every 2200 px: so each frame names the stops in pixels
(`#A78BFA 726px`, `#38BDF8 1452px`, ...) for the periods that touch the canvas, with the colour
at x 0 and x 1920 as the first and last stop. Measured at frame 75 (shift 600): the letter at
x 600 is (94, 172, 249), the formula gives (95, 172, 248); at x 1100 (122, 211, 250) against
(121, 211, 250). The E starts at y 460, which is baseline 620 minus Inter's cap height.

### footage

`import clip from "./assets/clip.mp4"` and `<Video src={clip} muted>` (`reference/media-fx.md`
§1). The decode is ffmpeg's with the file's BT.709 limited-range tags: measured, frame 40
differs from `ffmpeg`'s own PNG of it by 0.34 on average over the top-left 1200×600.

The picture in picture is the same clip at 480×270; supermotion converts a clip drawn at a
quarter of its size at a quarter (media-fx.md §1, "Small boxes"). `borderRadius: 20` and the
`boxShadow` are on the `<Video>`'s style. It starts at clip frame 60 and wraps at 300: `<Video
loop>` with `trimStart` begins again at `trimStart` (tsx/video.tsx `clipSeconds`), not at 0, so
the clip sits in two `<Sequence>`s (`reference/api.md`): frames 0 to 239 with `trimStart={2}` and
frames 240 to 299 from the start. Measured: at frame 40 the PiP is ffmpeg's frame 100 (mean
difference 1.9, against 90.7 for frame 40). The 4 px border is a `View` with `borderWidth: 4`
over the video: white at x 1392 to 1395, 1868 to 1871, y 762 to 765 and 1028 to 1031.

The lower third is a `View` of `rgba(11,16,32,0.85)` whose `left` is `-800 + 864·ease((f −
15)/24)`, with the two texts at `left: 32` and `textTop(60, 48)`, `textTop(104, 30)`; `frame
NNN` is `{`frame ${String(f).padStart(3, "0")}`}`. Measured at frame 40: left edge 64, the fill
over the video is (17, 24, 50), the formula gives (18, 24, 50); title ink 910 to 955 for baseline
946, "frame 040" ink 967 to 989 for baseline 990. Both videos are `muted`; the clip has no audio
stream, and supermotion writes no audio track into the file.

### long

The bars are 24 `View`s with `top: 760 − height`. Measured at frame 100: all 24 tops within 1.5
px of the formula, bottoms at 759, x 96 + 73·i to +43, bar 0 `#7C3AED`, bar 12 (89, 126, 243),
bar 23 `#38BDF8`.

The caption is one `<Text>` centred on the canvas with a nested `<Text>` per word for its colour,
words joined by single spaces; `captionAt(f)` takes the caption with `from <= f < to`. Measured at
frame 100: "caption" in `#FFD23F`, ink 870 to 933 for baseline 920, ink centre 961. The clock is
`Math.floor(f / 30)` as `MM:SS`, right-aligned in a box ending at 1856. The progress line is a
`View` of width `1920·f/1799` (measured 0 to 106 at frame 100, 106.7 by the formula).

The sound is `<Audio src={tone} />` with `import tone from "./assets/tone.wav"`
(`reference/audio-captions.md`; `reference/api.md`: `<Audio src from? trimStart? ...>`). `supermotion
timeline long.tsx` lists it as `asset:/assets/tone.wav  0.00s-end  gain 1.0`, and the file carries
AAC LC at 192 kb/s.

## What Super Motion cannot do here

- Import a file from outside the project folder, through a symlink too, so `setup.sh` copies
  `assets/` in (36 MB).
- Run with an ffmpeg older than 9.1 (an error, not a warning), which Ubuntu 24.04's and the
  benchmark machine's ffmpeg is, hence the pinned build in `./ffmpeg`.
- Default to the benchmark's encoder: its preset is veryfast, and `--hardware auto` on Linux takes
  a hardware encoder when there is one. Both tracks name `--preset medium --hardware software`.
- Set the number of x264 threads (x264's own default is used).
- Loop a trimmed `<Video>` from the start of the file: `<Video loop trimStart>` repeats the
  trimmed range, hence the two sequences for the picture in picture.
- Place a gradient of a given width and offset behind text (`backgroundSize`,
  `backgroundPosition`, `background-repeat` do not exist), hence the stop positions in pixels.
- Keep a `filter: blur()` at CSS's standard deviation: NSH's is twice CSS's. Not a defect, but a
  reader of the scene files should know that `blur(60px)` here is the scene's σ 60.
- `--renderer gpu` needs a Vulkan adapter. A shader pass (`ShaderEffect`, `<Layer matte={element}>`,
  `<ClipTo>`) also needs one on the CPU painter ("this composition uses a shader, and no GPU
  adapter was found"). These scenes use none (the blurs are CSS filters, the text mask is
  `backgroundClip: "text"`), so all five render on a machine without a GPU; `mesa-vulkan-drivers`
  is installed anyway for tools that do.
- The Linux native encoder (`--encoder native`, GStreamer) is not installed: not needed by the
  three tracks. The packages are in supermotion's CI lists if a sweep entry wants them.

## What was tried and was slower

Nothing is claimed from the development machine: by rule nothing was timed there for the record.
The settings that could be faster or slower on the benchmark machine are the eight entries of
`sweep.json`, for the coordinator's sweep. What the documentation or the code rules out for the
tuned track, so it was not tried: `--draft` and `--scale` (change the size), `--gop` and
`--max-rate` (encoder settings), `--allow-software-gpu` (a CPU adapter painting as a GPU),
`--cache` (kept between runs), `--motion-blur` (adds work). In the scenes, the one choice made for
speed without changing the picture is `muted` on the two videos of footage, which skips their
sound mix; the clip has no audio stream.

## Checks done

- Stills at `round(k·(N−1)/9)` and other frames of each scene, measured against the scene files as
  listed above (`supermotion still`, skill "The Loop", step 5).
- `supermotion check` on all five (skill, step 4): 0 errors. The warnings are the footage's own
  cuts (`MOTION_W003`) and the counter text changing each frame (`MOTION_W012`), which the scenes
  ask for.
- `supermotion diff` between the default output and the tuned ones of each scene: every frame
  above 0.99 similarity, whichever painter made the tuned frames (the CPU and GPU painters differ
  by antialiasing, as supermotion's own parity tests allow).
- `ffprobe` on all fifteen outputs: H.264 High, yuv420p, 1920×1080, 30 fps, BT.709 limited
  range, 150, 300 and 1800 frames, 5, 10 and 60 s; AAC LC 192 kb/s on `long` and no audio stream
  on the others. The audio of `long` decoded and compared with `assets/tone.wav`: AAC's
  quantisation noise only, with and without `--segments`.