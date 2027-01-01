#!/usr/bin/env python3
import io
import os
import struct
import subprocess
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = Path(os.environ.get("OUT", HERE.parent))
TOOL = os.environ.get("SUPERMOTION", "supermotion")
CHARTS = ["time", "first", "memory", "disk", "scenes"]
VARIANTS = ["light", "light-phone", "dark", "dark-phone"]
STILLS = {"scenes-light-phone", "scenes-dark-phone"}
FINISHED_FRAME = "200"
FLAT_VIOLET = (91, 43, 208)
FRAME_MS = [33, 33, 34]
LIMIT_KB = 700
LOSSLESS = dict(lossless=True, quality=100, method=6)
STREAKS = dict(quality=86, method=6)


def paint(command, name, target, *more):
    subprocess.run([TOOL, command, "nsh.tsx", "--composition", name, "--scale", "2", "--renderer", "cpu", "-o", target, *more], cwd=HERE, check=True, stdout=subprocess.DEVNULL)


def still(name, scratch):
    source, target = f"{scratch}/{name}.png", OUT / f"{name}.webp"
    paint("still", name, source, "--frame", FINISHED_FRAME)
    Image.open(source).convert("RGBA").save(target, **LOSSLESS)
    return name, 1, 0, target.stat().st_size


def chunk(kind, body):
    return kind + struct.pack("<I", len(body)) + body + b"\0" * (len(body) % 2)


def patch(pixels, changed, options):
    rows, columns = np.flatnonzero(changed.any(1)), np.flatnonzero(changed.any(0))
    top, left = rows[0] & ~1, columns[0] & ~1
    box = np.s_[top : rows[-1] + 1, left : columns[-1] + 1]
    part = pixels[box].copy()
    part[~changed[box]] = 0
    file = io.BytesIO()
    Image.fromarray(part).save(file, "WEBP", **options)
    data, at, kept = file.getvalue(), 12, b""
    while at < len(data):
        end = at + 8 + struct.unpack_from("<I", data, at + 4)[0]
        end += end % 2
        if data[at : at + 4] in (b"ALPH", b"VP8 ", b"VP8L"):
            kept += data[at:end]
        at = end
    return left, top, part.shape[1], part.shape[0], kept


def three(number):
    return int(number).to_bytes(3, "little")


def animate(name, scratch):
    full = sorted(Path(scratch, name).glob("*.png"))
    flat = sorted(Path(scratch, f"{name}-flat").glob("*.png"))
    frames, before, streaks = [], None, None
    for index, paths in enumerate(zip(full, flat, strict=True)):
        now, base = (np.array(Image.open(path).convert("RGBA")) for path in paths)
        inside = (base == (*FLAT_VIOLET, 255)).all(2)
        now[~inside] = 0
        parts = []
        changed = np.ones(inside.shape, bool) if before is None else (base != before).any(2)
        if changed.any():
            parts.append(patch(base, changed, LOSSLESS))
        moved = inside if streaks is None else inside & (now != streaks).any(2)
        if moved.any():
            near = np.zeros_like(inside)
            for row in range(0, inside.shape[0], 16):
                near[row : row + 16] = moved[row : row + 16].any(1).any()
            parts.append(patch(now, inside & near, STREAKS))
        before, streaks = base, now
        ms = FRAME_MS[index % 3]
        if not parts:
            frames[-1][1] += ms
        elif len(parts) == 1:
            frames.append([parts[0], ms])
        else:
            frames += [[parts[0], ms // 2], [parts[1], ms - ms // 2]]
    height, width = before.shape[:2]
    body = chunk(b"VP8X", bytes([0x12, 0, 0, 0]) + three(width - 1) + three(height - 1)) + chunk(b"ANIM", bytes(6))
    for (left, top, wide, high, data), ms in frames:
        body += chunk(b"ANMF", three(left // 2) + three(top // 2) + three(wide - 1) + three(high - 1) + three(ms) + b"\0" + data)
    target = OUT / f"{name}.webp"
    target.write_bytes(b"RIFF" + struct.pack("<I", len(body) + 4) + b"WEBP" + body)
    return name, len(frames), sum(ms for _, ms in frames), target.stat().st_size


def main():
    names = sys.argv[1:] or [f"{chart}-{variant}" for chart in CHARTS for variant in VARIANTS]
    large = []
    with tempfile.TemporaryDirectory() as scratch, ProcessPoolExecutor(8) as pool:
        jobs = []
        for name in names:
            if name in STILLS:
                jobs.append(pool.submit(still, name, scratch))
                continue
            paint("frames", name, f"{scratch}/{name}")
            paint("frames", name, f"{scratch}/{name}-flat", "--props", '{"flat": true}')
            jobs.append(pool.submit(animate, name, scratch))
        for name, frames, ms, size in (job.result() for job in jobs):
            print(f"{name}: {frames} frames, {ms / 1000:.2f} s, {size / 1000:.0f} kB", flush=True)
            if size > LIMIT_KB * 1000:
                large.append(name)
    if large:
        raise SystemExit("too large: " + ", ".join(large))


if __name__ == "__main__":
    main()
