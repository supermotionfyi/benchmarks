# Banner and social picture

The pictures at the top of the main README and the social preview, as one Super Motion project. `nsh.tsx` has five compositions:

| Composition | Size | Output |
|---|---|---|
| `banner-light`, `banner-dark` | 1600x540, 100 frames at 25 fps | `../banner-light-motion.webp`, `../banner-dark-motion.webp`, and frame 0 as `../banner-light.webp`, `../banner-dark.webp` |
| `banner-light-phone`, `banner-dark-phone` | 800x560, still | `../banner-light-phone.webp`, `../banner-dark-phone.webp` |
| `social-preview` | 1280x640, still | `../../social-preview.png` |

To draw them again, with `supermotion` on your PATH and Python 3 with Pillow:

```sh
bash docs/brand/supermotion/render.sh
```

The Runner, the run cycle, the shader and the background pictures in `assets/plates` are Super Motion's own, from the [supermotion.fyi](https://supermotion.fyi) website. The text is set in Onest, at three weights cut from the variable font, under the [SIL Open Font License](assets/fonts/Onest-OFL.txt).
