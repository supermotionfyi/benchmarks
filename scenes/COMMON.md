# Shared values

1920x1080, 30 fps. `f` is the frame number from 0, `t = f / 30`. Positions are pixels from the top left. Angles are degrees, clockwise. Font: Inter from `assets/fonts` (400, 600, 700). Use exactly these formulas; no spring or easing helpers, because each tool defines them differently.

`clamp(x) = min(1, max(0, x))`, `ease(x) = 1 - (1 - clamp(x))^3`. Colours are sRGB hex, blended linearly per sRGB channel. Transforms are about the element's centre. Shadows are written `x y blur colour` with CSS meaning.
