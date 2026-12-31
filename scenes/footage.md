# footage: 300 frames

- `assets/clip.mp4` (1920x1080, 30 fps, 300 frames, H.264) full frame, frame `f` of the clip on frame `f`.
- The same clip again at 480x270, radius 20, bottom right with a 48 px margin, starting from clip frame 60, wrapping at 300, with a 4 px white border drawn inside that 480x270 outline, over the video, and shadow `0 12px 32px rgba(0,0,0,0.5)`.
- Lower third: box 760x130 at (64, 886), radius 16, #0B1020 at 85%, its left edge moving from x -800 to x 64 with `ease((f - 15) / 24)`. In it "Picture in picture", Inter 700, 48 px, #F8FAFC, left 32, baseline 60, and `frame NNN`, the timeline frame `f` padded to 3 digits, Inter 400, 30 px, #94A3B8, left 32, baseline 104.
- The clip is BT.709, limited range, and must be decoded that way.
- Silent. An empty audio stream is allowed if the tool always writes one.
