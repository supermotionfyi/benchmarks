# long: 1800 frames

- Background: linear gradient at 160 degrees, #0B1020 to #312E81.
- 24 vertical bars, `i` 0-23, width 44, radius 8, x `96 + i * 73`, bottom y 760, height `60 + 200 * (0.5 + 0.5 * sin(f / 9 + i * 0.6)) * (0.5 + 0.5 * sin(f / 47 + i))`, colour mixed from #7C3AED to #38BDF8 by `i / 23`.
- Captions: `assets/captions.json`, a list of `{from, to, words}`. A caption is active while `from <= f < to`. It is centred at x 960, baseline y 920, Inter 700, 64 px, words separated by single spaces. Words are #94A3B8; the current word, index `floor((f - from) / (to - from) * words.length)`, is #FFD23F.
- Clock `MM:SS` showing `floor(f / 30)` seconds, Inter 600, 36 px, #F8FAFC, right edge x 1856, baseline y 92.
- Progress line at the bottom: y 1072, height 8, #FFD23F, width `1920 * f / 1799`.
- Audio: `assets/tone.wav` (48 kHz stereo, 60 s) from frame 0, at full level.
