# Shared values

1920x1080, 30 fps. `f` is the frame number from 0, `t = f / 30`. Positions are pixels from the top left. Angles are degrees, clockwise. Font: Inter from `assets/fonts` (400, 600, 700). Use exactly these formulas; no spring or easing helpers, because each tool defines them differently.

`clamp(x) = min(1, max(0, x))`, `ease(x) = 1 - (1 - clamp(x))^3`. Colours are sRGB hex, blended linearly per sRGB channel. Transforms are about the element's centre. Shadows are written `x y blur colour` with CSS meaning.

## Exact meanings

- The argument of every `sin` and `cos` is in radians. Rotations and gradient directions are in degrees.
- Gradients follow CSS `linear-gradient`: 0 points up, 90 points right, clockwise, and the line is sized so the corners get the end colours.
- A shadow's blur value B is the CSS blur radius, a Gaussian with standard deviation B / 2.
- `(x, y)` is a shape's top-left corner unless the scene says centre. Circles inside cards are placed by their bounding box.
- Colours are mixed and layers blended on gamma-encoded sRGB values. No linear-light conversion.
- An element with opacity is one group: its shadow, fill and children fade together.
- Draw order is the order in the scene file; repeated elements are drawn in ascending index.
- Positions and sizes keep their fractions. Only the canvas edge clips, unless a scene says otherwise.
- Text: kerning on, letter spacing 0, default figures, no other font features. Centring and right alignment use the advance width. Numbers are plain integers without separators.
- Each tool uses its own Gaussian blur and its own edge handling. Lowering blur quality, resolution or sample count to save time is not allowed.
