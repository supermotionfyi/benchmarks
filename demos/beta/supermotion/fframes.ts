export type Spring = { mass: number; stiffness: number; damping: number };
export type Ease = Spring | "linear";

export interface Key<T> {
  at: number;
  end?: number;
  from: T;
  to: T;
  ease: Ease;
}

export interface Transform {
  tx: number;
  ty: number;
  rot: number;
  ox: number | null;
  oy: number | null;
  sx: number;
  sy: number;
  kx: number;
  ky: number;
}

export interface Line {
  text: string;
  width: number;
  dx: number;
  dy: number;
}

export interface FontMetrics {
  upem: number;
  mono: boolean;
  monoAdvance: number | null;
  xHeight: number;
  adv: Record<string, number>;
}

export interface Cue {
  start: number;
  end: number;
  text: string;
}

type Mix<T> = (a: T, b: T, p: number) => T;

export function springProgress(s: Spring, t: number): number {
  const zeta = s.damping / (2 * Math.sqrt(s.stiffness * s.mass));
  const w0 = Math.sqrt(s.stiffness / s.mass);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const b = (zeta * w0) / wd;
    return 1 - Math.exp(-t * zeta * w0) * (Math.cos(wd * t) + b * Math.sin(wd * t));
  }
  return 1 - (1 + w0 * t) * Math.exp(-t * w0);
}

export function springDuration(s: Spring): number {
  const step = 0.166667;
  let elapsed = 0;
  let settled = 0;
  for (let i = 0; i < 400000; i++) {
    elapsed += step;
    if (Math.fround(springProgress(s, elapsed)) === 1) {
      settled++;
      if (settled >= 128) break;
    } else {
      settled = 0;
    }
  }
  return elapsed * step;
}

function solver(ease: Ease, span: number): [(t: number) => number, number] {
  if (typeof ease === "string") return [(t) => t / span, span];
  const d = Math.min(springDuration(ease), span);
  return [(t) => springProgress(ease, t), d];
}

interface Range<T> {
  start: number;
  end: number;
  from: T;
  to: T;
  at: (t: number) => number;
}

export function timeline<T>(keys: Key<T>[], mix: Mix<T>): (t: number) => T {
  const sorted = [...keys].sort((a, b) => a.at - b.at);
  const ranges: Range<T>[] = [];
  sorted.forEach((key, i) => {
    const next = sorted[i + 1];
    let span: number;
    if (key.end !== undefined) span = key.end - key.at;
    else if (next) span = next.at - key.at;
    else if (typeof key.ease !== "string") span = Infinity;
    else return;
    const [at, d] = solver(key.ease, span);
    const range = { start: key.at, end: key.at + d, from: key.from, to: key.to, at };
    ranges.push(range);
    if (next && next.at > range.end) ranges.push({ start: range.end, end: next.at, from: key.to, to: key.to, at: () => 0 });
  });
  const final = sorted[sorted.length - 1].to;
  if (sorted[0].at > 0) ranges.unshift({ start: 0, end: sorted[0].at, from: sorted[0].from, to: sorted[0].from, at: () => 0 });
  return (t: number) => {
    const r = ranges.find((c) => t >= c.start && t < c.end);
    return r ? mix(r.from, r.to, r.at(t - r.start)) : final;
  };
}

export const mixNumber: Mix<number> = (a, b, p) => a + (b - a) * p;

export function animate(keys: Key<number>[]): (t: number) => number {
  return timeline(keys, mixNumber);
}

export function runtime(ease: Ease, max: number): (t: number, on: number, from: number, to: number) => number {
  const [at, d] = solver(ease, max);
  return (t, on, from, to) => (t < on ? from : t > on + d ? to : mixNumber(from, to, at(t - on)));
}

export const identity = (): Transform => ({ tx: 0, ty: 0, rot: 0, ox: null, oy: null, sx: 1, sy: 1, kx: 0, ky: 0 });

export const translate = (tx: number, ty: number): Transform => ({ ...identity(), tx, ty });

export const rotate = (rot: number, ox: number | null = null, oy: number | null = null): Transform => ({ ...identity(), rot, ox, oy });

export const scale = (s: number): Transform => ({ ...identity(), sx: s, sy: s });

export const skew = (kx: number, ky: number): Transform => ({ ...identity(), kx, ky });

export function mixTransform(a: Transform, b: Transform, p: number): Transform {
  const n = mixNumber;
  return {
    tx: n(a.tx, b.tx, p),
    ty: n(a.ty, b.ty, p),
    rot: n(a.rot, b.rot, p),
    ox: a.ox ?? b.ox,
    oy: a.oy ?? b.oy,
    sx: n(a.sx, b.sx, p),
    sy: n(a.sy, b.sy, p),
    kx: n(a.kx, b.kx, p),
    ky: n(a.ky, b.ky, p),
  };
}

export function animateTransform(keys: Key<Transform>[]): (t: number) => Transform {
  return timeline(keys, mixTransform);
}

type Matrix = [number, number, number, number, number, number];

function mul(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

const rad = (deg: number) => (deg * Math.PI) / 180;

export function matrix(t: Transform): string {
  let m: Matrix = [1, 0, 0, 1, 0, 0];
  if (t.tx !== 0 || t.ty !== 0) m = mul(m, [1, 0, 0, 1, t.tx, t.ty]);
  if (t.rot !== 0) {
    const c = Math.cos(rad(t.rot));
    const s = Math.sin(rad(t.rot));
    if (t.ox !== null && t.oy !== null) {
      m = mul(m, [1, 0, 0, 1, t.ox, t.oy]);
      m = mul(m, [c, s, -s, c, 0, 0]);
      m = mul(m, [1, 0, 0, 1, -t.ox, -t.oy]);
    } else {
      m = mul(m, [c, s, -s, c, 0, 0]);
    }
  }
  if (t.sx !== 1 || t.sy !== 1) m = mul(m, [t.sx, 0, 0, t.sy, 0, 0]);
  if (t.kx !== 0) m = mul(m, [1, 0, Math.tan(rad(t.kx)), 1, 0, 0]);
  if (t.ky !== 0) m = mul(m, [1, Math.tan(rad(t.ky)), 0, 1, 0, 0]);
  return `matrix(${m.join(" ")})`;
}

export function hex(color: string): number[] {
  const n = color.length === 4 ? 3 : color.length === 5 ? 4 : color.length === 7 ? 6 : 8;
  const step = n > 4 ? 2 : 1;
  const out: number[] = [];
  for (let i = 0; i < n; i += step) {
    const h = color.slice(1 + i, 1 + i + step);
    out.push(step === 1 ? parseInt(h, 16) * 17 : parseInt(h, 16));
  }
  if (n < 8) out.push(255);
  return out;
}

export function rgb(c: number[]): string {
  const [r, g, b, a] = c.map((v) => Math.trunc(v));
  return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
}

export const mixColor: Mix<number[]> = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);

export function animateColor(keys: Key<string>[]): (t: number) => string {
  const run = timeline(
    keys.map((k) => ({ ...k, from: hex(k.from), to: hex(k.to) })),
    mixColor,
  );
  return (t) => rgb(run(t));
}

export function textWidth(m: FontMetrics, size: number, text: string): number {
  let total = 0;
  for (const ch of text) {
    const adv = m.mono ? m.monoAdvance : m.adv[ch];
    if (adv !== undefined && adv !== null) total += Math.floor((size * adv) / m.upem);
  }
  return total;
}

export function xHeight(m: FontMetrics, size: number): number {
  return (m.xHeight * size) / m.upem;
}

export function breakLines(value: string, m: FontMetrics, size: number, width: number, lineHeight: number, align: "left" | "center" | "right"): Line[] {
  const space = m.mono ? Math.floor((size * (m.monoAdvance ?? 0)) / m.upem) : Math.floor((size * (m.adv[" "] ?? 0)) / m.upem);
  const rows: { words: string[]; width: number }[] = [{ words: [], width: 0 }];
  for (const paragraph of value.split("\n")) {
    let first = true;
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const w = textWidth(m, size, word);
      const last = rows[rows.length - 1];
      const sep = last.width === 0 ? 0 : space;
      if (last.width + sep + w > width && last.words.length > 0) rows.push({ words: [word], width: w });
      else {
        last.width += sep + w;
        last.words.push(word);
      }
      first = false;
    }
    if (!first) rows.push({ words: [], width: 0 });
  }
  if (rows.length && rows[rows.length - 1].words.length === 0 && rows[rows.length - 1].width === 0) rows.pop();
  const px = lineHeight * size;
  return rows.map((row, index) => ({
    text: row.words.join(" "),
    width: row.width,
    dx: align === "center" ? Math.floor(Math.max(0, width - row.width) / 2) : align === "right" ? Math.max(0, width - row.width) : 0,
    dy: Math.trunc(index * px),
  }));
}

export function occupiedHeight(lines: Line[], lineHeight: number, size: number): number {
  return lines.length * Math.trunc(lineHeight * size);
}

export function cueAt(cues: Cue[], seconds: number): string {
  const ms = Math.trunc(seconds * 1000);
  for (let i = cues.length - 1; i >= 0; i--) if (ms >= cues[i].start && ms <= cues[i].end) return cues[i].text;
  return "";
}

export function smoothed(frames: number[][], first: number, index: number, level: number): number[] {
  const raw = frames[index - first];
  if (index < level * 2 + 1) return raw;
  const out = new Array(raw.length).fill(0);
  for (let i = index - level; i < index + level; i++) frames[i - first].forEach((v, k) => (out[k] += v));
  return out.map((v) => v / (level * 2));
}

export function centerLow(s: number[]): number[] {
  const mid = s.length / 2 - 1;
  return s.map((_, i) => (i < mid ? s[(mid - i) * 2] : i === mid ? s[0] : s[(i - mid) * 2 - 1]));
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
