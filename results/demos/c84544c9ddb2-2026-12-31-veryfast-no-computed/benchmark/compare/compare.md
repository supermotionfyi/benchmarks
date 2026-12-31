# Picture comparison at 10 fixed frames

Session benchmark, seed 42. Every pair at the fixed frames; SSIM below 0.95 is looked into by eye.

## arm / tuned

Frames: 0, 246, 492, 738, 984, 1231, 1477, 1723, 1969, 2215. Columns: supermotion.

![arm tuned](arm__tuned.jpg)

| Tool A | Tool B | Frames | SSIM mean | SSIM min | PSNR mean (dB) | PSNR min (dB) | Below 0.95 | Reason |
|---|---|---:|---:|---:|---:|---:|---|---|

Outputs used: supermotion: run cold, ok
