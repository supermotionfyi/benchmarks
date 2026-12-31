# effects: 150 frames

- Background: solid #05060A.
- 8 circles, `i` 0-7, diameter 520, colours in order #7C3AED #38BDF8 #F472B6 #FFD23F #22C55E #F97316 #6366F1 #14B8A6, opacity 0.7, each with a Gaussian blur of standard deviation 60 px, blended with "screen". Centre `(960 + 620 * cos(f / 40 + i * 0.785), 540 + 300 * sin(f / 31 + i * 0.785))`.
- Glass panel 1100x460, centre (960, 540), radius 40: what is behind it blurred with standard deviation 24 px, then a fill of white at 10%, then a 2 px inner border of white at 25%.
- "Effects", Inter 700, 220 px, centred at (960, 540), used as a mask over a horizontal linear gradient (from left to right, #FFFFFF, #A78BFA, #38BDF8, #FFFFFF at 0, 33, 66, 100%) that starts at canvas x 0, is 2200 px wide, repeats every 2200 px, and is shifted left by `(f * 8) mod 2200` px. The text is above the glass panel, with its baseline at y 620.
