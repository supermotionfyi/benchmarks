# Picture comparison at 10 fixed frames

Session benchmark, seed 42. Every pair at the fixed frames; SSIM below 0.95 is looked into by eye.

## arm / tuned

Frames: 0, 246, 492, 738, 984, 1231, 1477, 1723, 1969, 2215. Columns: supermotion, remotion, hyperframes, fframes.

![arm tuned](arm__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.973 | 0.936 | 35.67 | 26.83 |  (frames 984) |  |
| fframes | remotion | 10 | 0.973 | 0.937 | 35.66 | 26.90 |  (frames 984) |  |
| fframes | supermotion | 10 | 0.975 | 0.955 | 34.58 | 26.84 |  |  |
| hyperframes | remotion | 10 | 0.994 | 0.986 | 47.47 | 43.37 |  |  |
| hyperframes | supermotion | 10 | 0.973 | 0.953 | 34.12 | 27.27 |  |  |
| remotion | supermotion | 10 | 0.973 | 0.953 | 34.05 | 27.34 |  |  |

Outputs used: supermotion: run cold, ok; remotion: run cold, ok; hyperframes: run cold, ok; fframes: run cold, ok

## svg-in-3d / tuned

Frames: 0, 27, 53, 80, 106, 133, 159, 186, 212, 239. Columns: supermotion, remotion, hyperframes, fframes.

![svg-in-3d tuned](svg-in-3d__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.994 | 0.993 | 40.66 | 39.26 |  |  |
| fframes | remotion | 10 | 0.995 | 0.994 | 40.80 | 39.36 |  |  |
| fframes | supermotion | 10 | 0.992 | 0.990 | 38.31 | 36.83 |  |  |
| hyperframes | remotion | 10 | 0.997 | 0.997 | 49.14 | 47.86 |  |  |
| hyperframes | supermotion | 10 | 0.992 | 0.991 | 38.61 | 37.57 |  |  |
| remotion | supermotion | 10 | 0.992 | 0.991 | 38.66 | 37.69 |  |  |

Outputs used: supermotion: run cold, ok; remotion: run cold, ok; hyperframes: run cold, ok; fframes: run cold, ok

## neon-triangle / tuned

Frames: 0, 40, 80, 120, 160, 199, 239, 279, 319, 359. Columns: supermotion, remotion, hyperframes, fframes.

![neon-triangle tuned](neon-triangle__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.993 | 0.991 | 36.48 | 35.50 |  |  |
| fframes | remotion | 10 | 0.995 | 0.994 | 43.14 | 40.81 |  |  |
| fframes | supermotion | 10 | 0.993 | 0.992 | 36.12 | 35.16 |  |  |
| hyperframes | remotion | 10 | 0.994 | 0.993 | 37.18 | 36.35 |  |  |
| hyperframes | supermotion | 10 | 0.995 | 0.994 | 40.68 | 38.60 |  |  |
| remotion | supermotion | 10 | 0.992 | 0.991 | 35.64 | 34.60 |  |  |

Outputs used: supermotion: run cold, ok; remotion: run cold, ok; hyperframes: run cold, ok; fframes: run cold, ok
