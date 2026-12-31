# To do

## Hardware encoding on an NVIDIA L4

Status: not started. Starting an L4 machine on Colab uses credits, so ask the owner first.

### Why
The published results use an A100, which has no hardware video encoder. Every tool encodes with x264 on the processor there. An L4 has two NVENC encoders, so it can show how fast each tool is when the graphics card also encodes.

This is a separate test. Its times must not be mixed with the A100 results, because the GPU and the processor are both different.

### Questions to answer
- How much time does NVENC save in each scene? Expect the most in simple scenes and little in heavy 3D, where drawing is the slow part.
- Does Super Motion's direct path to NVENC, which skips the copy through main memory, work on a real card? It has not been tested by this project.
- How do file size and picture quality compare with x264?

### Before the run
- [ ] Get the owner's OK for the L4 machine.
- [ ] Record the GPU, driver, processor count and memory. Check that `nvidia-smi` works and that ffmpeg can encode a test clip with `h264_nvenc`.
- [ ] Find out which Super Motion settings use the direct path, and which send frames through ffmpeg. Confirm from the log which one ran. The direct path does not accept sound, so use silent scenes for it.
- [ ] Super Motion's `tuned-any-encoder` uses `--hardware auto`. Confirm that it picks NVENC on the L4.
- [ ] HyperFrames uses `--gpu`. Remotion uses its hardware acceleration option. Confirm from each log that NVENC ran and that nothing fell back to x264 silently.
- [ ] The FFrames build here has no NVENC. Look for a supported way to add it. If there is none, say so in the results.
- [ ] Choose comparable quality settings. CRF 18 in x264 and CQ 18 in NVENC are not the same quality, so match by measured quality or bit rate and publish both.

### The run
- [ ] Run everything on Colab, one render at a time.
- [ ] Repeat `default` and `tuned` on the L4 as the x264 baseline for that machine.
- [ ] Run all scenes with `bash reproduce.sh --tracks default,tuned,tuned-any-encoder`.
- [ ] Run the three demos the same way with `reproduce-demos.sh`.
- [ ] Time Super Motion's direct path separately from NVENC through ffmpeg.
- [ ] Add a 4K scene, where encoding and copying matter more.

### Publishing
- [ ] Give the L4 its own table, with time, file size, SSIM and the encoder each tool used.
- [ ] Include the scenes Super Motion loses.
- [ ] Commit the raw results and the exact commands.
- [ ] Stop the L4 machine when the run ends.
