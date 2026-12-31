# FFrames clean compile cost

Machine: `c84544c9ddb2`.

Clean `cargo build --release --locked` time and `build/target` size per demo, separate from render times. The `Compile (s)` column in `report.md` is only the no-change check that each FFrames render command runs, not the clean compile below. Super Motion, Remotion and HyperFrames have no compile step.

| Demo | Clean compile (s) | build/target (bytes) | Crates |
|---|---:|---:|---:|
| arm | 132.179 | 2787008832 | 488 |
| svg-in-3d | 128.210 | 2765452400 | 488 |
| neon-triangle | 102.174 | 2716895612 | 456 |

Crates are the `[[package]]` entries in each demo's `Cargo.lock`.
