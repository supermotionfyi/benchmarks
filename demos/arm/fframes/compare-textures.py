#!/usr/bin/env python3
import hashlib
import struct
import sys
import zlib
from pathlib import Path


def decode_png(path):
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"{path}: not a PNG")
    pos = 8
    idat = bytearray()
    width = height = bit_depth = color_type = interlace = None
    while pos < len(data):
        length = struct.unpack(">I", data[pos:pos + 4])[0]
        kind = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + length]
        pos += 12 + length
        if kind == b"IHDR":
            width, height, bit_depth, color_type, _, _, interlace = struct.unpack(">IIBBBBB", body)
        elif kind == b"IDAT":
            idat += body
        elif kind == b"IEND":
            break
    if bit_depth != 8 or color_type != 6 or interlace != 0:
        raise ValueError(f"{path}: expected 8-bit RGBA PNG")
    raw = zlib.decompress(bytes(idat))
    stride = width * 4
    out = bytearray(height * stride)
    prev = bytearray(stride)
    p = 0
    for y in range(height):
        filt = raw[p]
        p += 1
        row = bytearray(raw[p:p + stride])
        p += stride
        if filt == 1:
            for i in range(4, stride):
                row[i] = (row[i] + row[i - 4]) & 255
        elif filt == 2:
            for i in range(stride):
                row[i] = (row[i] + prev[i]) & 255
        elif filt == 3:
            for i in range(stride):
                left = row[i - 4] if i >= 4 else 0
                row[i] = (row[i] + ((left + prev[i]) >> 1)) & 255
        elif filt == 4:
            for i in range(stride):
                left = row[i - 4] if i >= 4 else 0
                up = prev[i]
                corner = prev[i - 4] if i >= 4 else 0
                pa = abs(up - corner)
                pb = abs(left - corner)
                pc = abs(left + up - 2 * corner)
                prediction = left if pa <= pb and pa <= pc else (up if pb <= pc else corner)
                row[i] = (row[i] + prediction) & 255
        elif filt != 0:
            raise ValueError(f"{path}: unsupported filter {filt}")
        out[y * stride:(y + 1) * stride] = row
        prev = row
    return width, height, bytes(out)


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    if len(sys.argv) != 3:
        print("usage: compare-textures.py <assets-dir> <generated-dir>", file=sys.stderr)
        return 2
    assets = Path(sys.argv[1])
    generated = Path(sys.argv[2])
    names = sorted(p.name for p in assets.glob("*.png"))
    if not names:
        print(f"{assets}: no PNG files", file=sys.stderr)
        return 2
    status = 0
    for name in names:
        a = assets / name
        g = generated / name
        if not g.exists():
            print(f"{name}: MISSING generated file")
            status = 1
            continue
        wa, ha, pa = decode_png(a)
        wg, hg, pg = decode_png(g)
        if (wa, ha) != (wg, hg):
            print(f"{name}: DIMENSION asset {wa}x{ha} {sha256(a)[:16]} generated {wg}x{hg} {sha256(g)[:16]}")
            status = 1
            continue
        n = len(pa)
        diffs = [abs(pa[i] - pg[i]) for i in range(n)]
        changed = sum(1 for d in diffs if d)
        texels = wa * ha
        changed_texels = sum(1 for i in range(0, n, 4) if pa[i:i + 4] != pg[i:i + 4])
        verdict = "IDENTICAL" if changed == 0 else "DIFF"
        print(
            f"{name}: {verdict} asset {wa}x{ha} {sha256(a)[:16]} generated {sha256(g)[:16]} "
            f"bytes_diff={changed}/{n} ({100 * changed / n:.2f}%) "
            f"texels_diff={changed_texels}/{texels} ({100 * changed_texels / texels:.2f}%) "
            f"max={max(diffs)} mean_abs={sum(diffs) / n:.4f}"
        )
        if changed:
            status = 1
    return status


if __name__ == "__main__":
    raise SystemExit(main())
