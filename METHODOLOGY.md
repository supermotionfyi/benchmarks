# Methodology

Committed before the first result. Any later change is listed at the bottom with its reason.

## Question
How long does each tool take to turn the same picture into the same kind of file on the same machine, and what does it cost in memory?

## Scenes
All 1920x1080, 30 fps. Exact values are in `scenes/*.md`. Each tool implements them the way its own documentation recommends, but the scene file decides the picture.

| Scene | Frames | What it tests |
|---|---:|---|
| title | 150 | Little work per frame: start-up cost |
| cards | 150 | 60 moving, rotating cards with shadows and changing text |
| effects | 150 | Large blurs, gradients, transparency and masks |
| footage | 300 | A 1080p H.264 clip with text and a picture-in-picture |
| long | 1800 | One minute of captions and simple motion with an audio track |

## Two tracks
- **default**: the documented render command, with only the size, codec and output path set.
- **tuned**: the fastest documented settings we can find for that tool on this machine, including GPU and worker count. Each tool's maintainers would recognise the command. Worker counts and other on/off speed settings are chosen by a short sweep on the benchmark machine before the measured runs, with the same number of tries offered to every tool. The sweep results are published.

Both tracks must produce H.264 High, yuv420p, 1920x1080, 30 fps, AAC audio where the scene has it. Software x264 at CRF 18, preset medium, wherever the tool can set it. This holds for the tuned track too: tuning may change how frames are made, not the encoder settings. If a tool cannot set them, the table says what it used. A second tuned run may use any encoder, and is reported apart.

## What counts as the same picture
Every output is compared with the other tools at 10 frames, `round(k * (frames - 1) / 9)` for k 0 to 9, by SSIM and by eye. Any pair below 0.95 SSIM is looked into and the reason published. Text rasterisation differs, so this is a check for missing or simplified work, not a score. A scene that does not match is fixed or marked invalid, never timed quietly.

## Measuring
- One machine, one tool, one scene, one render at a time. The harness refuses to start twice, and before every run it waits until the processor and GPU are under 10% busy, or stops. Machine, driver and all versions are recorded.
- Before anything else, `harness/gpu-driver.sh` registers the NVIDIA driver with EGL and Vulkan where the machine image forgot to. Without it Chrome and FFrames draw in software on Google Colab while Super Motion finds the GPU by itself.
- Wall time of the whole command, from launch to closed file. Includes start-up and bundling.
- First run is reported as cold. Then 5 measured runs, order shuffled between tools with a recorded seed. Median, minimum and maximum are published.
- Caches a tool keeps between runs are cleared before every measured run if they hold anything made from a scene or its assets. What a tool has learned about the machine, such as a GPU check, stays, as do its own compiled code caches. Installed packages, browsers and compiled binaries stay. FFrames compiles the video into a program, so its compile time is reported in its own column, next to totals with and without it. What each `clean.sh` deletes is listed in the results.
- Setup cost has its own table, for every tool: install or compile time from an empty folder, time to rebuild after changing one line of a scene, and disk space used by packages, browsers, toolchains and build output. In FFrames a video is a Rust program, so compiling it, and compiling it again after an edit, is part of using it. Super Motion, HyperFrames and Remotion are installed ready-made and read the scene files, so they have no compile step.
- Peak memory is the sum over the whole process tree, sampled every 50 ms. The main figure is proportional set size (PSS), which splits shared pages between processes, so browser-based tools are not charged twice. Plain resident size is published too.
- Every file is checked with ffprobe: frame count, size, pixel format, duration, audio.
- Failures, crashes and unsupported scenes are published as such.

## Conflict of interest
Super Motion's own project wrote this. To offset that, each other tool is set up by someone told to make that tool win, and corrections are welcome.

## Changes
- 2026-12-31, before any timed run: a review of the scene files found wording two people could read differently (gradient direction, radians, text position, draw order, a jump in the effects gradient). Each was given one meaning in `scenes/`. The comparison frames and SSIM limit, the encoder rule for the tuned track, the FFrames totals and the PSS memory figure were also made explicit.
- 2026-12-31, before any timed run: added the setup cost table (compile time, rebuild time, disk space).
- 2026-12-31, before any timed run: caches that only describe the machine are kept, and tuned settings are chosen by a sweep on the benchmark machine. HyperFrames 0.10.84 has no x264 preset setting and uses `faster`, which is quicker than the `medium` used elsewhere; its rows will say so.
- 2026-12-31, before any timed run: added the GPU driver step above, after a trial showed the browser-based tools were not reaching the GPU.
- 2026-12-31, before any timed run: Super Motion is installed from its ready-made build, as a user would, not compiled from source.
- 2026-12-31, before any timed run: the first picture comparison found two scene mistakes. The HyperFrames blur in `effects` was twice the specified strength, and the small video in the FFrames `footage` restarted at the wrong clip frame. Both were fixed. The comparison script also paired frames wrongly between files with different time bases; that was fixed and has a test.
- 2026-12-31, after the first timed run: setup cost was measured again, three times per tool. In the first pass HyperFrames found its Chrome already downloaded, which made its install look shorter and smaller, and the Remotion setup script ran apt for packages that were already there. Both are fixed. Render times were not affected and were not measured again.
- 2026-12-31, after publishing: disk space is now split into the tool and its ffmpeg. The first table counted ffmpeg for the tools whose setup brings one and not for HyperFrames, which uses the system's. Super Motion's setup also stopped unpacking `ffplay` (182 MB), which rendering does not use, and was measured again, three times.
- 2026-12-31, after publishing: Super Motion's setup now downloads the ffmpeg 9.1 build of 30 November (`n9.1-7`) instead of the one of 30 December (`n9.1-69`) that the published runs used. Daily builds are deleted after 14 days and month-end builds are kept for two years, so the old link would have stopped working.
- 2026-12-31: added three demos with their own command. Tuned settings come from one sweep pass over all three demos, and each job gets one cold run and 3 measured runs.
- 2026-12-31: Super Motion's `arm` and `svg-in-3d` demos now use `antialias={2}`, which is 4x MSAA at the output size, as in the other tools. They used `antialias={4}`, which draws at twice the width and height as well, four times the pixels. Two runs of each on the A100 went from 131.7 to 128.8 s for the arm and from 12.9 to 12.5 s for svg-in-3d. SSIM against the FFrames frames changed by 0.004 at most. No demo result had been published.
- 2026-12-31: published the demo results. Super Motion was measured again with unreleased speed work (`tools/supermotion/next.patch`), on the same machine about four hours after the other tools and with nothing else running. Its arm scene now keeps particle data in `computed`, which slightly shortens the blur on the sparks in 47 of 2216 frames. The first run, with Super Motion 0.2.3 and its failed arm render, is kept beside the new one.
- 2026-12-31, after publishing the demos: added a table with the x264 preset `veryfast`, Super Motion's own default, for every tool that can set it. All four tools ran together, with a new sweep. The report counts the preset as a deviation from `medium`, as intended. The size of the arm video is now shown for both presets.
- 2027-01-01: added 19 Super Motion ports of FFrames' demos. Their times against FFrames, one run each with its first compile counted, are in `demos/README.md`. Super Motion was measured again the same day with the official build of commit b87855d, three runs per demo, middle one shown.
- 2027-01-01, after publishing: every FFrames total now counts its first compile plus one render, and the compile and the render have their own columns. Until now the main charts showed render times and the compile stood in another table. The data is the same.
