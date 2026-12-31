# Picture comparison at 10 fixed frames

Session benchmark, seed 42. Every pair at the fixed frames; SSIM below 0.95 is looked into by eye.

## cards / default

Frames: 0, 17, 33, 50, 66, 83, 99, 116, 132, 149. Columns: fframes, hyperframes, remotion, supermotion.

![cards default](cards__default.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.984 | 0.981 | 30.86 | 28.34 |  |  |
| fframes | remotion | 10 | 0.982 | 0.979 | 37.48 | 34.55 |  |  |
| fframes | supermotion | 10 | 0.989 | 0.987 | 35.53 | 33.37 |  |  |
| hyperframes | remotion | 10 | 0.975 | 0.970 | 30.51 | 27.99 |  |  |
| hyperframes | supermotion | 10 | 0.981 | 0.976 | 31.09 | 27.93 |  |  |
| remotion | supermotion | 10 | 0.987 | 0.984 | 39.09 | 37.43 |  |  |

Outputs used: fframes: run cold, ok; hyperframes: run cold, ok; remotion: run cold, ok; supermotion: run cold, ok

## effects / default

Frames: 0, 17, 33, 50, 66, 83, 99, 116, 132, 149. Columns: fframes, hyperframes, remotion, supermotion.

![effects default](effects__default.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.990 | 0.990 | 36.34 | 35.64 |  |  |
| fframes | remotion | 10 | 0.996 | 0.996 | 48.63 | 47.95 |  |  |
| fframes | supermotion | 10 | 0.995 | 0.995 | 37.91 | 36.90 |  |  |
| hyperframes | remotion | 10 | 0.990 | 0.990 | 36.37 | 35.58 |  |  |
| hyperframes | supermotion | 10 | 0.991 | 0.991 | 41.01 | 40.02 |  |  |
| remotion | supermotion | 10 | 0.995 | 0.995 | 37.86 | 36.87 |  |  |

Outputs used: fframes: run cold, ok; hyperframes: run cold, ok; remotion: run cold, ok; supermotion: run cold, ok

## footage / default

Frames: 0, 33, 66, 100, 133, 166, 199, 233, 266, 299. Columns: fframes, hyperframes, remotion, supermotion.

![footage default](footage__default.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.982 | 0.952 | 35.32 | 31.39 |  |  |
| fframes | remotion | 10 | 0.986 | 0.957 | 39.94 | 38.02 |  |  |
| fframes | supermotion | 10 | 0.984 | 0.957 | 34.59 | 31.40 |  |  |
| hyperframes | remotion | 10 | 0.981 | 0.951 | 34.96 | 30.40 |  |  |
| hyperframes | supermotion | 10 | 0.984 | 0.954 | 39.18 | 36.31 |  |  |
| remotion | supermotion | 10 | 0.984 | 0.959 | 34.34 | 30.42 |  |  |

Outputs used: fframes: run cold, ok; hyperframes: run cold, ok; remotion: run cold, ok; supermotion: run cold, ok

## long / default

Frames: 0, 200, 400, 600, 800, 999, 1199, 1399, 1599, 1799. Columns: fframes, hyperframes, remotion, supermotion.

![long default](long__default.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.995 | 0.994 | 38.55 | 37.62 |  |  |
| fframes | remotion | 10 | 0.997 | 0.997 | 43.43 | 43.20 |  |  |
| fframes | supermotion | 10 | 0.997 | 0.997 | 39.88 | 39.49 |  |  |
| hyperframes | remotion | 10 | 0.993 | 0.992 | 37.50 | 36.78 |  |  |
| hyperframes | supermotion | 10 | 0.996 | 0.995 | 42.73 | 41.51 |  |  |
| remotion | supermotion | 10 | 0.996 | 0.995 | 38.84 | 38.59 |  |  |

Outputs used: fframes: run cold, ok; hyperframes: run cold, ok; remotion: run cold, ok; supermotion: run cold, ok

## title / default

Frames: 0, 17, 33, 50, 66, 83, 99, 116, 132, 149. Columns: fframes, hyperframes, remotion, supermotion.

![title default](title__default.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.999 | 0.999 | 44.30 | 42.26 |  |  |
| fframes | remotion | 10 | 0.999 | 0.998 | 43.93 | 41.16 |  |  |
| fframes | supermotion | 10 | 0.999 | 0.998 | 41.73 | 40.59 |  |  |
| hyperframes | remotion | 10 | 0.998 | 0.997 | 41.52 | 37.25 |  |  |
| hyperframes | supermotion | 10 | 0.999 | 0.999 | 46.86 | 44.23 |  |  |
| remotion | supermotion | 10 | 0.998 | 0.997 | 40.34 | 36.63 |  |  |

Outputs used: fframes: run cold, ok; hyperframes: run cold, ok; remotion: run cold, ok; supermotion: run cold, ok

## cards / tuned

Frames: 0, 17, 33, 50, 66, 83, 99, 116, 132, 149. Columns: fframes, hyperframes, remotion, supermotion.

![cards tuned](cards__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.984 | 0.981 | 30.86 | 28.34 |  |  |
| fframes | remotion | 10 | 0.982 | 0.979 | 37.48 | 34.54 |  |  |
| fframes | supermotion | 10 | 0.989 | 0.986 | 35.51 | 33.34 |  |  |
| hyperframes | remotion | 10 | 0.975 | 0.970 | 30.51 | 27.99 |  |  |
| hyperframes | supermotion | 10 | 0.981 | 0.976 | 31.09 | 27.92 |  |  |
| remotion | supermotion | 10 | 0.987 | 0.985 | 39.29 | 37.63 |  |  |

Outputs used: fframes: run cold, ok; hyperframes: run cold, ok; remotion: run cold, ok; supermotion: run cold, ok

## effects / tuned

Frames: 0, 17, 33, 50, 66, 83, 99, 116, 132, 149. Columns: fframes, hyperframes, remotion, supermotion.

![effects tuned](effects__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.990 | 0.990 | 36.34 | 35.62 |  |  |
| fframes | remotion | 10 | 0.996 | 0.996 | 48.28 | 47.46 |  |  |
| fframes | supermotion | 10 | 0.994 | 0.993 | 37.48 | 36.57 |  |  |
| hyperframes | remotion | 10 | 0.990 | 0.990 | 36.37 | 35.61 |  |  |
| hyperframes | supermotion | 10 | 0.992 | 0.992 | 42.23 | 41.30 |  |  |
| remotion | supermotion | 10 | 0.994 | 0.993 | 37.49 | 36.61 |  |  |

Outputs used: fframes: run cold, ok; hyperframes: run cold, ok; remotion: run cold, ok; supermotion: run cold, ok

## footage / tuned

Frames: 0, 33, 66, 100, 133, 166, 199, 233, 266, 299. Columns: fframes, hyperframes, remotion, supermotion.

![footage tuned](footage__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.982 | 0.952 | 35.31 | 31.39 |  |  |
| fframes | remotion | 10 | 0.985 | 0.957 | 39.91 | 38.23 |  |  |
| fframes | supermotion | 10 | 0.984 | 0.957 | 34.54 | 31.40 |  |  |
| hyperframes | remotion | 10 | 0.982 | 0.952 | 34.89 | 30.67 |  |  |
| hyperframes | supermotion | 10 | 0.984 | 0.954 | 39.18 | 36.31 |  |  |
| remotion | supermotion | 10 | 0.985 | 0.960 | 34.34 | 30.67 |  |  |

Outputs used: fframes: run cold, ok; hyperframes: run cold, ok; remotion: run cold, ok; supermotion: run cold, ok

## long / tuned

Frames: 0, 200, 400, 600, 800, 999, 1199, 1399, 1599, 1799. Columns: fframes, hyperframes, remotion, supermotion.

![long tuned](long__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.995 | 0.994 | 38.55 | 37.62 |  |  |
| fframes | remotion | 10 | 0.997 | 0.997 | 43.42 | 43.18 |  |  |
| fframes | supermotion | 10 | 0.997 | 0.997 | 39.88 | 39.49 |  |  |
| hyperframes | remotion | 10 | 0.993 | 0.992 | 37.50 | 36.78 |  |  |
| hyperframes | supermotion | 10 | 0.996 | 0.995 | 42.73 | 41.51 |  |  |
| remotion | supermotion | 10 | 0.996 | 0.995 | 38.84 | 38.59 |  |  |

Outputs used: fframes: run cold, ok; hyperframes: run cold, ok; remotion: run cold, ok; supermotion: run cold, ok

## title / tuned

Frames: 0, 17, 33, 50, 66, 83, 99, 116, 132, 149. Columns: fframes, hyperframes, remotion, supermotion.

![title tuned](title__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|
| fframes | hyperframes | 10 | 0.999 | 0.999 | 44.30 | 42.25 |  |  |
| fframes | remotion | 10 | 0.999 | 0.998 | 43.93 | 41.16 |  |  |
| fframes | supermotion | 10 | 0.999 | 0.998 | 41.73 | 40.59 |  |  |
| hyperframes | remotion | 10 | 0.998 | 0.997 | 41.52 | 37.25 |  |  |
| hyperframes | supermotion | 10 | 0.999 | 0.999 | 46.86 | 44.23 |  |  |
| remotion | supermotion | 10 | 0.998 | 0.997 | 40.34 | 36.63 |  |  |

Outputs used: fframes: run cold, ok; hyperframes: run cold, ok; remotion: run cold, ok; supermotion: run cold, ok
