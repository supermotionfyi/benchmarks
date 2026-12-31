# Picture comparison at 10 fixed frames

Session benchmark, seed 42. Every pair at the fixed frames; SSIM below 0.95 is looked into by eye.

## arm / default

Frames: 0, 246, 492, 738, 984, 1231, 1477, 1723, 1969, 2215. Columns: supermotion, remotion, hyperframes, fframes.

![arm default](arm__default.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.972 | 0.936 | 35.66 | 26.82 |  (frames 984) |  |
| fframes | remotion | 10 | 0.972 | 0.936 | 35.69 | 26.85 |  (frames 984) |  |
| fframes | supermotion | 10 | 0.975 | 0.954 | 34.65 | 26.83 |  |  |
| hyperframes | remotion | 10 | 0.994 | 0.987 | 47.99 | 43.44 |  |  |
| hyperframes | supermotion | 10 | 0.974 | 0.953 | 34.15 | 27.25 |  |  |
| remotion | supermotion | 10 | 0.974 | 0.952 | 34.19 | 27.34 |  |  |

Outputs used: supermotion: run cold, ok; remotion: run cold, ok; hyperframes: run cold, ok; fframes: run cold, ok

## svg-in-3d / default

Frames: 0, 27, 53, 80, 106, 133, 159, 186, 212, 239. Columns: supermotion, remotion, hyperframes, fframes.

![svg-in-3d default](svg-in-3d__default.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.994 | 0.993 | 40.68 | 39.24 |  |  |
| fframes | remotion | 10 | 0.994 | 0.993 | 40.73 | 39.33 |  |  |
| fframes | supermotion | 10 | 0.992 | 0.990 | 38.24 | 36.84 |  |  |
| hyperframes | remotion | 10 | 0.997 | 0.997 | 49.52 | 48.17 |  |  |
| hyperframes | supermotion | 10 | 0.992 | 0.992 | 38.96 | 37.82 |  |  |
| remotion | supermotion | 10 | 0.992 | 0.992 | 38.93 | 37.86 |  |  |

Outputs used: supermotion: run cold, ok; remotion: run cold, ok; hyperframes: run cold, ok; fframes: run cold, ok

## neon-triangle / default

Frames: 0, 40, 80, 120, 160, 199, 239, 279, 319, 359. Columns: supermotion, remotion, hyperframes, fframes.

![neon-triangle default](neon-triangle__default.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.993 | 0.992 | 36.54 | 35.55 |  |  |
| fframes | remotion | 10 | 0.996 | 0.995 | 43.44 | 41.05 |  |  |
| fframes | supermotion | 10 | 0.994 | 0.992 | 36.16 | 35.19 |  |  |
| hyperframes | remotion | 10 | 0.995 | 0.994 | 37.32 | 36.56 |  |  |
| hyperframes | supermotion | 10 | 0.995 | 0.994 | 40.80 | 38.66 |  |  |
| remotion | supermotion | 10 | 0.993 | 0.992 | 35.68 | 34.64 |  |  |

Outputs used: supermotion: run cold, ok; remotion: run cold, ok; hyperframes: run cold, ok; fframes: run cold, ok

## arm / tuned

Frames: 0, 246, 492, 738, 984, 1231, 1477, 1723, 1969, 2215. Columns: supermotion, remotion, hyperframes, fframes.

![arm tuned](arm__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.972 | 0.936 | 35.65 | 26.82 |  (frames 984) |  |
| fframes | remotion | 10 | 0.972 | 0.936 | 35.69 | 26.85 |  (frames 984) |  |
| fframes | supermotion | 10 | 0.975 | 0.954 | 34.65 | 26.83 |  |  |
| hyperframes | remotion | 10 | 0.994 | 0.987 | 47.99 | 43.44 |  |  |
| hyperframes | supermotion | 10 | 0.974 | 0.953 | 34.15 | 27.25 |  |  |
| remotion | supermotion | 10 | 0.974 | 0.952 | 34.19 | 27.34 |  |  |

Outputs used: supermotion: run cold, ok; remotion: run cold, ok; hyperframes: run cold, ok; fframes: run cold, ok

## svg-in-3d / tuned

Frames: 0, 27, 53, 80, 106, 133, 159, 186, 212, 239. Columns: supermotion, remotion, hyperframes, fframes.

![svg-in-3d tuned](svg-in-3d__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.994 | 0.993 | 40.68 | 39.24 |  |  |
| fframes | remotion | 10 | 0.994 | 0.993 | 40.73 | 39.33 |  |  |
| fframes | supermotion | 10 | 0.992 | 0.990 | 38.24 | 36.84 |  |  |
| hyperframes | remotion | 10 | 0.997 | 0.997 | 49.51 | 48.13 |  |  |
| hyperframes | supermotion | 10 | 0.992 | 0.992 | 38.96 | 37.82 |  |  |
| remotion | supermotion | 10 | 0.992 | 0.992 | 38.93 | 37.86 |  |  |

Outputs used: supermotion: run cold, ok; remotion: run cold, ok; hyperframes: run cold, ok; fframes: run cold, ok

## neon-triangle / tuned

Frames: 0, 40, 80, 120, 160, 199, 239, 279, 319, 359. Columns: supermotion, remotion, hyperframes, fframes.

![neon-triangle tuned](neon-triangle__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.993 | 0.992 | 36.54 | 35.55 |  |  |
| fframes | remotion | 10 | 0.996 | 0.995 | 43.44 | 41.02 |  |  |
| fframes | supermotion | 10 | 0.994 | 0.992 | 36.16 | 35.19 |  |  |
| hyperframes | remotion | 10 | 0.995 | 0.994 | 37.32 | 36.55 |  |  |
| hyperframes | supermotion | 10 | 0.995 | 0.994 | 40.80 | 38.66 |  |  |
| remotion | supermotion | 10 | 0.993 | 0.992 | 35.68 | 34.65 |  |  |

Outputs used: supermotion: run cold, ok; remotion: run cold, ok; hyperframes: run cold, ok; fframes: run cold, ok
