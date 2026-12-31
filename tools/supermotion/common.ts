// Shared by the five scenes: the exact formulas of scenes/COMMON.md and two helpers for NSH.
// Everything here is a pure function of its input, so a frame is the same at any worker count.

export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => 1 - (1 - clamp(x)) ** 3;

type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: Rgb): string {
  const part = (v: number) => Math.round(clamp01(v)).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

const clamp01 = (v: number) => Math.min(255, Math.max(0, v));

// A colour mixed between two sRGB hex colours, per channel on the gamma-encoded values.
export function mix(from: string, to: string, t: number): string {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  return rgbToHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
}

// The first baseline of an Inter <Text> sits this far below the top of its box: Inter's
// ascender is 2728 of its 2816 units per em.
export const INTER_ASCENT = 0.96875;
export const textTop = (baseline: number, fontSize: number) => baseline - INTER_ASCENT * fontSize;