# FFrames clean compile cost

Machine: `c84544c9ddb2`.

Clean `cargo build --release --locked` time and `build/target` size per demo, separate from render times. The `Compile (s)` column in `report.md` is only the no-change check that each FFrames render command runs, not the clean compile below. Super Motion, Remotion and HyperFrames have no compile step.

| Demo | Clean compile (s) | build/target (bytes) | Crates |
|---|---:|---:|---:|

Crates are the `[[package]]` entries in each demo's `Cargo.lock`.
