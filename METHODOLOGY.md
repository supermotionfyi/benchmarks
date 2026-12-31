# Methodology

Committed before the first result. Any later change is listed at the bottom with its reason.

## Question
How long does each tool take to turn the same picture into the same kind of file on the same machine, and what does it cost in memory?

## Scenes
All 1920x1080, 30 fps. Exact values are in `scenes/*.md`. Each tool implements them the way its own documentation recommends.

| Scene | Frames | What it tests |
|---|---:|---|
| title | 150 | Little work per frame: start-up cost |
| cards | 150 | 60 moving, rotating cards with shadows and changing text |
| effects | 150 | Large blurs, gradients, transparency and masks |
| footage | 300 | A 1080p H.264 clip with text and a picture-in-picture |
| long | 1800 | One minute of captions and simple motion with an audio track |

## Two tracks
- **default**: the documented render command, with only the size, codec and output path set.
- **tuned**: the fastest documented settings we can find for that tool on this machine, including GPU and worker count. Each tool's maintainers would recognise the command.

Both must produce H.264 High, yuv420p, 1920x1080, 30 fps, AAC audio where the scene has it. Software x264 at CRF 18, preset medium, wherever the tool can set it. If a tool cannot, the table says what it used. A second tuned run may use any encoder, and is reported apart.

## What counts as the same picture
Every output is compared with the other tools at 10 fixed frames, by SSIM and by eye. Text rasterisation differs, so this is a check for missing or simplified work, not a score. A scene that does not match is fixed or marked invalid, never timed quietly.

## Measuring
- One machine, one job at a time, nothing else running. Machine, driver and all versions are recorded.
- Wall time of the whole command, from launch to closed file. Includes start-up and bundling.
- First run is reported as cold. Then 5 measured runs, order shuffled between tools with a recorded seed. Median, minimum and maximum are published.
- Caches a tool keeps between runs are cleared before every measured run. Installed packages, browsers and compiled binaries stay. FFrames compiles the video into a program, so its compile time is reported in its own column.
- Peak memory is the sum over the whole process tree, sampled every 50 ms.
- Every file is checked with ffprobe: frame count, size, pixel format, duration, audio.
- Failures, crashes and unsupported scenes are published as such.

## Conflict of interest
Super Motion's own project wrote this. To offset that, each other tool is set up by someone told to make that tool win, and corrections are welcome.

## Changes
None yet.
