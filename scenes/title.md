# title: 150 frames

- Background: solid #0B1020.
- Rounded square 220x220, radius 36, colour #7C3AED, centre (960, 360), rotation `f * 1.2`, scale `0.6 + 0.4 * ease(f / 20)`.
- "Hello from code", Inter 700, 120 px, #F8FAFC, centred at x 960, baseline y 660. Opacity `clamp((f - 6) / 14)`, shifted down by `40 * (1 - ease((f - 6) / 20))`.
- "1920 x 1080, 30 fps", Inter 400, 40 px, #94A3B8, centred at x 960, baseline y 740. Opacity `clamp((f - 16) / 14)`.
- Bar, left x 660, y 800, height 8, radius 4, colour #38BDF8, width `600 * clamp(f / 149)`.
