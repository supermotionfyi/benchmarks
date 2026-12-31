# cards: 150 frames

- Background: linear gradient at 135 degrees, #040711 to #1E1B4B.
- 60 cards in 10 columns and 6 rows. Card `i` (0-59) has column `c = i mod 10`, row `r = floor(i / 10)`, size 160x140, centre `(120 + c * 186.7, 110 + r * 172)`.
- Card: radius 18, fill #0F172A, 1 px inner border #334155, shadow `0 14px 28px rgba(0,0,0,0.5)`.
- Offset x `6 * cos((f + 3i) / 19)`, y `10 * sin((f + 5i) / 14) + 60 * (1 - e)`, rotation `3.5 * sin((f + 7i) / 20)`, opacity `e`, with `e = ease((f - i / 2) / 18)`.
- In each card, from its top left: circle of diameter 14 at (16, 16), colour mixed between #38BDF8 and #F472B6 by `0.5 + 0.5 * sin((f + 9i) / 15)`. The number `floor(f * 2.4) + 17 * i`, Inter 700, 34 px, #F8FAFC, left 16, baseline 84. Track at (16, 112), 128x6, radius 3, #1E293B, filled from the left to `25% + ((3f + 19i) mod 75)%` of the track's width, in the circle's colour, clipped to the track's rounded shape.
