type Bezier = { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number };

const EASE_IN: Bezier = { x1: 0.42, y1: 0, x2: 1, y2: 1 };
const EASE_OUT: Bezier = { x1: 0, y1: 0, x2: 0.58, y2: 1 };
const EASE_IN_OUT: Bezier = { x1: 0.42, y1: 0, x2: 0.58, y2: 1 };

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function clampUnit(value: number): number {
  return value < -1 ? -1 : value > 1 ? 1 : value;
}

function solveTForX(x: number, a: number, b: number, c: number): number {
  const j = 1 / Math.max(c, Math.sqrt(x));
  const k = x * j;
  const l = k * j;
  const s = c * j;
  const q = b * l;
  const m = s * s + q;
  const h = -s * (s * s + 1.5 * q) - a * k * l;
  const d = h * h - m * m * m;
  let v: number;
  if (m === 0 || d > 1e-12 * h * h) {
    const u = -Math.cbrt(h < 0 ? h - Math.sqrt(d) : h + Math.sqrt(d));
    v = u + m / u;
    if (Number.isNaN(v)) v = 0;
  } else {
    const r = Math.sqrt(m);
    v = 2 * r * Math.cos(Math.acos(clampUnit(-h / (m * r))) / 3);
  }
  return Math.min(1, k / (v + s));
}

function bezier(curve: Bezier, x: number): number {
  if (curve.x1 === curve.y1 && curve.x2 === curve.y2) return x;
  if (!(x > 0 && x < 1)) return clamp01(x);
  const t = solveTForX(x, (3 * curve.x1 - 3 * curve.x2 + 1) / 2, curve.x2 - 2 * curve.x1, curve.x1);
  const inner = (3 * curve.y1 - 3 * curve.y2 + 1) * t + 3 * (curve.y2 - 2 * curve.y1);
  return (inner * t + 3 * curve.y1) * t;
}

export function easeIn(x: number): number {
  return bezier(EASE_IN, x);
}

export function easeOut(x: number): number {
  return bezier(EASE_OUT, x);
}

export function easeInOut(x: number): number {
  return bezier(EASE_IN_OUT, x);
}

export type Spring = { readonly mass: number; readonly stiffness: number; readonly damping: number };

export function springSolve(spring: Spring, t: number): number {
  const zeta = spring.damping / (2 * Math.sqrt(spring.stiffness * spring.mass));
  const w0 = Math.sqrt(spring.stiffness / spring.mass);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const b = (zeta * w0) / wd;
    return 1 - Math.exp(-t * zeta * w0) * (Math.cos(wd * t) + b * Math.sin(wd * t));
  }
  return 1 - (1 + w0 * t) * Math.exp(-t * w0);
}

function runtime(seconds: number, duration: number, solve: (x: number) => number): number {
  if (seconds <= 0) return 0;
  if (seconds >= duration) return 1;
  return solve(seconds);
}

const ENTER_SPRING: Spring = { mass: 1, stiffness: 150, damping: 18 };
const ENTER_SECONDS = 3;
const FADE_SECONDS = 0.3;
const EXIT_SECONDS = 0.2;

export function enterProgress(seconds: number): number {
  return runtime(seconds, ENTER_SECONDS, (t) => springSolve(ENTER_SPRING, t));
}

export function fadeProgress(seconds: number): number {
  return runtime(seconds, FADE_SECONDS, (t) => easeOut(t / FADE_SECONDS));
}

export function exitProgress(seconds: number): number {
  return runtime(seconds, EXIT_SECONDS, (t) => easeIn(t / EXIT_SECONDS));
}

export function diveProgress(seconds: number, duration: number): number {
  return runtime(seconds, duration, (t) => easeInOut(t / duration));
}
