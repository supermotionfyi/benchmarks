export const WIDTH = 1920;
export const HEIGHT = 1080;
export const FPS = 60;
export const BEAT = 0.454522;
export const DOWNBEAT0 = 2.14851;
export const TOTAL_SECONDS = 127.5;
export const TOTAL_FRAMES = Math.round(TOTAL_SECONDS * FPS);

export function beatTime(beat: number): number {
  return DOWNBEAT0 + beat * BEAT;
}

export function beatFrame(beat: number): number {
  return Math.round(beatTime(beat) * FPS);
}

export function spanFrames(start: number | null, end: number | null): number {
  const a = start === null ? 0 : beatFrame(start);
  const b = end === null ? TOTAL_FRAMES : beatFrame(end);
  return b - a;
}

export function gsec(globalFrame: number): number {
  return globalFrame / FPS;
}

export function gbeat(globalFrame: number): number {
  return (gsec(globalFrame) - DOWNBEAT0) / BEAT;
}

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function prog(x: number, a: number, b: number): number {
  return clamp01((x - a) / (b - a));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function expoOut(t: number): number {
  const u = clamp01(t);
  return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u);
}

export function expoIn(t: number): number {
  const u = clamp01(t);
  return u <= 0 ? 0 : Math.pow(2, 10 * u - 10);
}

export function cubicInOut(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function quartOut(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u * u;
}

export function dampSpring(t: number, stiffness: number, damping: number): number {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness);
  const zeta = damping / (2 * w0);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0) / wd * Math.sin(wd * t));
  }
  return 1 - (1 + w0 * t) * Math.exp(-w0 * t);
}

export function snap(beats: number): number {
  return dampSpring(beats * BEAT, 320, 22);
}

export function soft(beats: number): number {
  return dampSpring(beats * BEAT, 170, 15);
}

export function pulse(beat: number, sharpness: number): number {
  const f = beat - Math.floor(beat);
  return Math.exp(-f * sharpness);
}

export function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.547;
  return x - Math.floor(x);
}

export function fract(x: number): number {
  return x - Math.trunc(x);
}

export function remEuclid(a: number, b: number): number {
  return ((a % b) + b) % b;
}

export const PUMPING: readonly (readonly [number, number])[] = [
  [48, 80],
  [96, 160],
  [208, 236],
  [240, 268],
];

export const GLITCH_CUTS: readonly number[] = [32, 56, 62, 66, 72, 80, 128, 144, 224];

export const DROPS: readonly number[] = [48, 96, 144, 208];

export const SECTIONS: readonly (readonly [number, string])[] = [
  [-99, "00 / PROMPT"],
  [0, "01 / ORIGIN"],
  [32, "02 / CODE"],
  [48, "03 / GPU"],
  [56, "04 / TEXT"],
  [62, "05 / IMAGE"],
  [66, "06 / VIDEO"],
  [72, "07 / SHADER"],
  [80, "08 / SCALE"],
  [96, "09 / BENCHMARK"],
  [128, "10 / PREVIEW"],
  [160, "11 / AGENTS"],
  [208, "12 / GPU"],
  [224, "13 / RECAP"],
  [236, "14 / DONE"],
  [240, "15 / FFRAMES"],
];

export const SCENE_WINDOWS = {
  prompt: { start: null as number | null, end: 0 as number | null, from: 0, durationInFrames: spanFrames(null, 0) },
  origin: { start: 0, end: 32, from: beatFrame(0), durationInFrames: spanFrames(0, 32) },
  code: { start: 32, end: 48, from: beatFrame(32), durationInFrames: spanFrames(32, 48) },
  gpu: { start: 48, end: 56, from: beatFrame(48), durationInFrames: spanFrames(48, 56) },
  text: { start: 56, end: 62, from: beatFrame(56), durationInFrames: spanFrames(56, 62) },
  image: { start: 62, end: 66, from: beatFrame(62), durationInFrames: spanFrames(62, 66) },
  video: { start: 66, end: 72, from: beatFrame(66), durationInFrames: spanFrames(66, 72) },
  shader: { start: 72, end: 80, from: beatFrame(72), durationInFrames: spanFrames(72, 80) },
  scale: { start: 80, end: 96, from: beatFrame(80), durationInFrames: spanFrames(80, 96) },
  benchmark: { start: 96, end: 128, from: beatFrame(96), durationInFrames: spanFrames(96, 128) },
  preview: { start: 128, end: 160, from: beatFrame(128), durationInFrames: spanFrames(128, 160) },
  agents: { start: 160, end: 208, from: beatFrame(160), durationInFrames: spanFrames(160, 208) },
  render: { start: 208, end: 224, from: beatFrame(208), durationInFrames: spanFrames(208, 224) },
  recap: { start: 224, end: 236, from: beatFrame(224), durationInFrames: spanFrames(224, 236) },
  done: { start: 236, end: 240, from: beatFrame(236), durationInFrames: spanFrames(236, 240) },
  outro: { start: 240, end: null as number | null, from: beatFrame(240), durationInFrames: spanFrames(240, null) },
} as const;
