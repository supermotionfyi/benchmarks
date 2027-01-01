import { CAMERA_POSE, LETTERS } from "./data";

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];
export type EaseKind =
  | { readonly kind: "linear" }
  | { readonly kind: "bezier"; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }
  | { readonly kind: "spring"; readonly mass: number; readonly stiffness: number; readonly damping: number };

export const EASE_LINEAR: EaseKind = { kind: "linear" };
export const EASE_IN: EaseKind = { kind: "bezier", x1: 0.42, y1: 0, x2: 1, y2: 1 };
export const EASE_OUT: EaseKind = { kind: "bezier", x1: 0, y1: 0, x2: 0.58, y2: 1 };
export const EASE_IN_OUT: EaseKind = { kind: "bezier", x1: 0.42, y1: 0, x2: 0.58, y2: 1 };

export function bezier(x1: number, y1: number, x2: number, y2: number): EaseKind {
  return { kind: "bezier", x1, y1, x2, y2 };
}

export function springEase(mass: number, stiffness: number, damping: number): EaseKind {
  return { kind: "spring", mass, stiffness, damping };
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
    const cand = u + m / u;
    v = Number.isNaN(cand) ? 0 : cand;
  } else {
    const r = Math.sqrt(m);
    const ratio = Math.max(-1, Math.min(1, -h / (m * r)));
    v = 2 * r * Math.cos(Math.acos(ratio) / 3);
  }
  return Math.min(1, k / (v + s));
}

function solveBezier(x: number, x1: number, y1: number, x2: number, y2: number): number {
  const cx1 = Math.max(0, Math.min(1, x1));
  const cx2 = Math.max(0, Math.min(1, x2));
  if (cx1 === y1 && cx2 === y2) return x;
  if (!(x > 0 && x < 1)) return Math.max(0, Math.min(1, x));
  const t = solveTForX(x, (3 * cx1 - 3 * cx2 + 1) * 0.5, cx2 - 2 * cx1, cx1);
  return (((3 * y1 - 3 * y2 + 1) * t + 3 * (y2 - 2 * y1)) * t + 3 * y1) * t;
}

function solveSpring(t: number, mass: number, stiffness: number, damping: number): number {
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const w0 = Math.sqrt(stiffness / mass);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const b = (zeta * w0) / wd;
    return 1 - Math.exp(-t * zeta * w0) * (Math.cos(wd * t) + b * Math.sin(wd * t));
  }
  return 1 - (1 + w0 * t) * Math.exp(-t * w0);
}

export type Keyframe = {
  readonly start: number;
  readonly end?: number;
  readonly from: number;
  readonly to: number;
  readonly ease: EaseKind;
};

export function evalTimeline(seconds: number, keys: readonly Keyframe[]): number {
  if (keys.length === 0) return 0;
  if (seconds < keys[0].start) return keys[0].from;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const nextStart = i + 1 < keys.length ? keys[i + 1].start : undefined;
    const end = k.end ?? (nextStart !== undefined ? nextStart : k.ease.kind === "spring" ? Number.POSITIVE_INFINITY : k.start);
    if (seconds < end) {
      const elapsed = seconds - k.start;
      let progress: number;
      if (k.ease.kind === "linear") {
        const dur = end - k.start;
        progress = dur > 0 ? Math.max(0, Math.min(1, elapsed / dur)) : 1;
      } else if (k.ease.kind === "bezier") {
        const dur = end - k.start;
        const raw = dur > 0 ? elapsed / dur : 1;
        progress = solveBezier(raw, k.ease.x1, k.ease.y1, k.ease.x2, k.ease.y2);
      } else {
        progress = solveSpring(Math.max(0, elapsed), k.ease.mass, k.ease.stiffness, k.ease.damping);
      }
      return k.from + (k.to - k.from) * progress;
    }
    if (nextStart !== undefined && seconds < nextStart) {
      return k.to;
    }
  }
  return keys[keys.length - 1].to;
}

export function remEuclid(a: number, b: number): number {
  return ((a % b) + b) % b;
}

export type ObjectPose = {
  icon: number;
  center: Vec3;
  right: Vec3;
  down: Vec3;
  size: number;
  stretch: Vec2;
  heat: number;
  soot: number;
  pixels: number;
  angles: Vec3;
  bounds: [number, number, number, number];
};

type RingExcursion = {
  readonly start: number;
  readonly departure: number;
  readonly arrival: number;
  readonly returnStart: number;
  readonly returnEnd: number;
};

const EXCURSIONS: readonly RingExcursion[] = [
  { start: 200, departure: 190, arrival: 205, returnStart: 214, returnEnd: 225 },
  { start: 237, departure: 227, arrival: 242, returnStart: 249, returnEnd: 259 },
  { start: 265, departure: 261, arrival: 270, returnStart: 280, returnEnd: 294 },
];

function turn(p: Vec3, a: number, b: number, angle: number): Vec3 {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  const out: Vec3 = [p[0], p[1], p[2]];
  out[a] = c * p[a] - s * p[b];
  out[b] = s * p[a] + c * p[b];
  return out;
}

function rotateBasis(p: Vec3, angles: Vec3): Vec3 {
  return turn(turn(turn(p, 0, 2, angles[0]), 1, 2, angles[1]), 0, 1, angles[2]);
}

function withStretch(obj: ObjectPose, stretch: Vec2): ObjectPose {
  const low: Vec2 = [1440, 1080];
  const high: Vec2 = [0, 0];
  const corners: readonly [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let c = 0; c < 4; c++) {
    const [cx, cy] = corners[c];
    const p0 = obj.center[0] + (cx * obj.right[0] * stretch[0] + cy * obj.down[0] * stretch[1]) * obj.size * 0.5;
    const p1 = obj.center[1] + (cx * obj.right[1] * stretch[0] + cy * obj.down[1] * stretch[1]) * obj.size * 0.5;
    const p2 = obj.center[2] + (cx * obj.right[2] * stretch[0] + cy * obj.down[2] * stretch[1]) * obj.size * 0.5;
    const sx = 720 + (1250 * p0) / p2;
    const sy = 540 + (1250 * p1) / p2;
    if (sx < low[0]) low[0] = sx;
    if (sy < low[1]) low[1] = sy;
    if (sx > high[0]) high[0] = sx;
    if (sy > high[1]) high[1] = sy;
  }
  const x = Math.max(0, Math.floor(low[0] - 2));
  const y = Math.max(0, Math.floor(low[1] - 2));
  const w = Math.min(1440, Math.ceil(high[0] + 2)) - x;
  const h = Math.min(1080, Math.ceil(high[1] + 2)) - y;
  return {
    ...obj,
    stretch: [stretch[0], stretch[1]],
    bounds: [x, y, w, h],
  };
}

export function createObject(icon: number, center: Vec3, size: number, angles: Vec3, heat: number): ObjectPose {
  const base: ObjectPose = {
    icon,
    center: [center[0], center[1], center[2]],
    right: rotateBasis([1, 0, 0], angles),
    down: rotateBasis([0, 1, 0], angles),
    size,
    stretch: [1, 1],
    heat,
    soot: 0,
    pixels: 32,
    angles: [angles[0], angles[1], angles[2]],
    bounds: [0, 0, 0, 0],
  };
  return withStretch(base, [1, 1]);
}

function cloneObject(o: ObjectPose): ObjectPose {
  return {
    icon: o.icon,
    center: [o.center[0], o.center[1], o.center[2]],
    right: [o.right[0], o.right[1], o.right[2]],
    down: [o.down[0], o.down[1], o.down[2]],
    size: o.size,
    stretch: [o.stretch[0], o.stretch[1]],
    heat: o.heat,
    soot: o.soot,
    pixels: o.pixels,
    angles: [o.angles[0], o.angles[1], o.angles[2]],
    bounds: [o.bounds[0], o.bounds[1], o.bounds[2], o.bounds[3]],
  };
}

function handoffObject(src: ObjectPose, target: ObjectPose, progress: number, lift: number): ObjectPose {
  const mix = (a: number, b: number) => a + (b - a) * progress;
  const center: Vec3 = [
    mix(src.center[0], target.center[0]),
    mix(src.center[1], target.center[1]) - Math.sin(progress * Math.PI) * lift,
    mix(src.center[2], target.center[2]),
  ];
  const angles: Vec3 = [
    mix(src.angles[0], target.angles[0]),
    mix(src.angles[1], target.angles[1]),
    mix(src.angles[2], target.angles[2]),
  ];
  const obj = createObject(src.icon, center, mix(src.size, target.size), angles, mix(src.heat, target.heat));
  obj.soot = mix(src.soot, target.soot);
  obj.pixels = mix(src.pixels, target.pixels);
  return withStretch(obj, [mix(src.stretch[0], target.stretch[0]), mix(src.stretch[1], target.stretch[1])]);
}

function continuedObject(cur: ObjectPose, prev: ObjectPose, elapsed: number): ObjectPose {
  const ext = (a: number, b: number) => a + (a - b) * elapsed;
  const obj = createObject(
    cur.icon,
    [ext(cur.center[0], prev.center[0]), ext(cur.center[1], prev.center[1]), ext(cur.center[2], prev.center[2])],
    ext(cur.size, prev.size),
    [ext(cur.angles[0], prev.angles[0]), ext(cur.angles[1], prev.angles[1]), ext(cur.angles[2], prev.angles[2])],
    cur.heat,
  );
  obj.soot = cur.soot;
  obj.pixels = cur.pixels;
  return withStretch(obj, cur.stretch);
}

function foregroundObject(src: ObjectPose, amount: number): ObjectPose {
  const ratio = 1 + (Math.min(550, src.center[2]) / src.center[2] - 1) * amount;
  const obj = createObject(
    src.icon,
    [src.center[0] * ratio, src.center[1] * ratio, src.center[2] * ratio],
    src.size * ratio,
    src.angles,
    src.heat,
  );
  obj.soot = src.soot;
  obj.pixels = src.pixels;
  return withStretch(obj, src.stretch);
}

export function heroObject(icon: number, x: number, y: number, size: number, time: number): ObjectPose {
  return createObject(
    icon,
    [x - 720, y - 540, 1250],
    size,
    [Math.sin(time * 6 + 0.4) * 0.8, 0.15 * Math.cos(time * 4), -0.1 + Math.sin(time * 2.7) * 0.25],
    0,
  );
}

export type Impact = {
  readonly at: number;
  readonly position: Vec2;
  readonly direction: Vec2;
  readonly icon: number;
  readonly approach: Vec2;
};

export type HeroExposure = {
  object: ObjectPose;
  titleOpacity: number;
};

export type LetterPose = {
  readonly position: Vec2;
  readonly angle: number;
  readonly scale: number;
};

export type Choreography = {
  readonly objects: ObjectPose[][];
  readonly impacts: Impact[];
  readonly heroes: {
    readonly code: HeroExposure[];
    readonly motion: HeroExposure[];
    readonly feeling: HeroExposure[];
  };
  readonly flight: LetterPose[][];
};

function baseChoreography(): ObjectPose[][] {
  const TAU = Math.PI * 2;
  const tilt: readonly Keyframe[] = [
    { start: 157 / 24, end: 175 / 24, from: 0.34, to: 0.63, ease: bezier(0.65, 0, 0.35, 1) },
    { start: 175 / 24, end: 188 / 24, from: 0.63, to: 0.5, ease: EASE_IN_OUT },
    { start: 188 / 24, end: 200 / 24, from: 0.5, to: 0.48, ease: EASE_IN_OUT },
    { start: 286 / 24, end: 300 / 24, from: 0.48, to: 0.98, ease: bezier(0.16, 1, 0.3, 1) },
  ];
  const explode: readonly Keyframe[] = [
    { start: 302 / 24, end: 312 / 24, from: 0, to: 1, ease: bezier(0.16, 1, 0.3, 1) },
  ];
  const frontAngle = 1.95;
  const departureRotation = frontAngle + Math.PI * 0.5 - (2 * TAU) / 12;
  const scatterRotation = departureRotation + (302 - 190) / 24;
  const spin: readonly Keyframe[] = [
    {
      start: 153 / 24,
      end: 302 / 24,
      from: departureRotation + (153 - 190) / 24,
      to: scatterRotation,
      ease: EASE_LINEAR,
    },
  ];
  const order = [10, 7, 0, 6, 11, 9, 3, 2, 1, 4, 8, 5];
  const targets: readonly Vec2[] = [
    [0, -420],
    [150, -100],
    [420, -280],
    [350, 140],
    [530, 100],
    [520, 340],
    [-80, 30],
    [-360, 350],
    [-480, -130],
    [-360, -50],
    [-240, 70],
    [180, 200],
  ];

  const all: ObjectPose[][] = [];
  for (let index = 0; index < 489; index++) {
    const t = index / 24;
    const open = evalTimeline(t, explode);
    const plane = evalTimeline(t, tilt);
    const rotation = evalTimeline(t, spin);
    const list: ObjectPose[] = [];
    if (index >= 48 && index < 93) {
      const positions: readonly Vec2[] = [
        [735, 351],
        [1060, 348],
        [960, 665],
        [1120, 869],
      ];
      const icons = [7, 1, 11, 0];
      for (let i = 0; i < 4; i++) {
        const local = index - 48;
        const phase = local * 0.11 + i * 2.3;
        const x = positions[i][0] + Math.sin(phase) * 15;
        const y = positions[i][1] + Math.cos(phase * 0.8) * 13;
        const obj = createObject(
          icons[i],
          [x - 720, y - 540, 1250],
          104,
          [Math.sin(phase * 0.82) * 0.68, 0.12, Math.sin(phase) * 0.16],
          0,
        );
        if (index >= 48 && index <= 54) obj.pixels = 16;
        else if (index >= 75 && index <= 77) obj.pixels = 12;
        else if (index >= 78 && index <= 81) obj.pixels = 6;
        else if (index >= 82 && index <= 84) obj.pixels = 10;
        else obj.pixels = 32;
        list.push(obj);
      }
    } else if (index >= 153 && index < 331) {
      for (let i = 0; i < order.length; i++) {
        const icon = order[i];
        const a = (i * TAU) / 12 + rotation - Math.PI * 0.5;
        const sinA = Math.sin(a);
        const cosA = Math.cos(a);
        const radius = 355;
        let x = cosA * radius;
        let y = sinA * radius * plane;
        let z = 1250 - sinA * 600 * Math.sqrt(1 - plane * plane);
        if (open > 0) {
          const a0 = (i * TAU) / 12 + scatterRotation - Math.PI * 0.5;
          const drift = Math.max(0, t - 13);
          x = Math.cos(a0) * radius * (1 - open) + targets[i][0] * open + drift * 45 * Math.sin(a0);
          y = Math.sin(a0) * radius * 0.98 * (1 - open) + targets[i][1] * open + drift * 32 * Math.cos(a0);
          z = 1250 + open * Math.sin(i * 3.7) * 140;
        }
        const roll = Math.sin(t * 0.9 + i) * 0.12 + open * (t - 12.58) * (i - 5) * 0.17;
        const yaw = Math.sin(t * 1.05 + i * 1.7) * 0.35 + open * (t - 12.58) * 0.75;
        let heat = 0;
        if (index < 157) {
          heat = 1 - (index - 153) * 0.14;
        } else if (icon === 3 || icon === 5) {
          heat = Math.max(0, Math.sin(t * 3 + i) - 0.85) * 4;
        }
        list.push(createObject(icon, [x, y, z], 195 - open * 35, [yaw, 0.1, roll], heat));
      }
    }
    list.sort((a, b) => b.center[2] - a.center[2]);
    all.push(list);
  }
  return all;
}

function ringExcursion(
  frames: ObjectPose[][],
  heroes: ObjectPose[],
  schedule: RingExcursion,
  keepSpinning: boolean,
): void {
  const TAU = Math.PI * 2;
  const { start, departure, arrival, returnStart, returnEnd } = schedule;
  const outwardSeconds = (arrival - departure) / 24;
  const returnSeconds = (returnEnd - returnStart) / 24;
  const pull: readonly Keyframe[] = [{ start: 0, end: outwardSeconds, from: 0, to: 1, ease: bezier(0.42, 0, 0.58, 1) }];
  const rejoin: readonly Keyframe[] = [{ start: 0, end: returnSeconds, from: 0, to: 1, ease: bezier(0.42, 0, 0.58, 1) }];
  const original = heroes.map((pose) => foregroundObject(pose, 1));
  const target = cloneObject(original[arrival - start]);
  const icon = target.icon;
  const end = start + heroes.length;
  const dest = frames[returnEnd].find((o) => o.icon === icon);
  if (!dest) return;
  const rollOffset = keepSpinning ? Math.ceil((original[returnStart - start].angles[2] - dest.angles[2]) / TAU) * TAU : 0;

  for (let index = departure; index <= returnEnd; index++) {
    const objects = frames[index];
    const selectedIdx = objects.findIndex((o) => o.icon === icon);
    if (selectedIdx !== -1) {
      const slot = cloneObject(objects[selectedIdx]);
      let pose: ObjectPose;
      if (index <= arrival) {
        const p = evalTimeline((index - departure) / 24, pull);
        pose = handoffObject(slot, target, p, 90);
      } else if (index < returnStart) {
        pose = cloneObject(original[index - start]);
      } else {
        const source =
          index < end
            ? cloneObject(original[index - start])
            : continuedObject(original[original.length - 1], original[original.length - 2], index + 1 - end);
        slot.angles[2] += rollOffset;
        const p = evalTimeline((index - returnStart) / 24, rejoin);
        pose = handoffObject(source, slot, p, -55);
      }
      objects[selectedIdx] = cloneObject(pose);
      if (index >= start && index < end) {
        heroes[index - start] = pose;
      }
    }
    objects.sort((a, b) => b.center[2] - a.center[2]);
  }
}

function buildMotionExposures(): HeroExposure[] {
  const arrive: readonly Keyframe[] = [{ start: 0, end: 0.166667, from: 0, to: 1, ease: bezier(0.12, 0.9, 0.22, 1) }];
  const normal = CAMERA_POSE[5];
  const tall = CAMERA_POSE[12];
  const flat = CAMERA_POSE[17];
  const defCurves: readonly (readonly Keyframe[])[] = [0, 1, 2].map((axis) => [
    { start: 5 / 24, end: 10 / 24, from: normal[axis], to: tall[axis], ease: bezier(0.42, 0, 0.58, 1) },
    { start: 10 / 24, end: 15 / 24, from: tall[axis], to: flat[axis], ease: bezier(0.42, 0, 0.58, 1) },
  ]);
  const out: HeroExposure[] = [];
  for (let index = 0; index < 16; index++) {
    const t = index / 24;
    const entry = evalTimeline(t, arrive);
    const sx = evalTimeline(t, defCurves[0]);
    const sy = evalTimeline(t, defCurves[1]);
    const roll = evalTimeline(t, defCurves[2]);
    const wide = Math.max(0, Math.min(1, (sx - 1) / 1.2));
    const object = withStretch(
      createObject(
        5,
        [-296 + wide * 25 - (1 - entry) * 60, -8 + (1 - entry) * 74, 1250],
        470 * (0.83 + entry * 0.17),
        [0.1, 0.035, roll],
        0,
      ),
      [sx, sy],
    );
    out.push({ object, titleOpacity: 1 });
  }
  return out;
}

function buildFlight(): LetterPose[][] {
  const gather: readonly Keyframe[] = [{ start: 2.541667, end: 2.666667, from: 0, to: 1, ease: EASE_IN }];
  const target = [-229, -181, -124, -47.5, 66, 167.5, 226];
  const samplePath = (index: number, i: number): Vec2 => {
    let phase = remEuclid(index * (0.8 + i * 0.025) + i * 3.1, 52);
    if (phase > 26) phase = 52 - phase;
    const sample = 3 + phase;
    const a = Math.floor(sample);
    const b = Math.min(a + 1, LETTERS.length - 1);
    const f = sample - a;
    const aa = LETTERS[a][i % 4];
    const bb = LETTERS[b][i % 4];
    let x = aa[0] + (bb[0] - aa[0]) * f;
    let y = aa[1] + (bb[1] - aa[1]) * f;
    if (i >= 4) {
      x = 1440 - x;
      y = 1080 - y;
    }
    return [
      60 + Math.max(0, Math.min(1440, x)) * (1320 / 1440),
      85 + Math.max(0, Math.min(1080, y)) * (910 / 1080),
    ];
  };
  const angles = [0, 0, 0, 0, 0, 0, 0];
  const letters: LetterPose[][] = [];
  for (let index = 0; index < 76; index++) {
    const g = evalTimeline(index / 24, gather);
    const poses: LetterPose[] = [];
    for (let i = 0; i < 7; i++) {
      const [x, y] = samplePath(index, i);
      const [px, py] = samplePath(index - 0.5, i);
      const speed = Math.hypot(x - px, y - py) * 2;
      const dir = i % 2 === 0 ? 1 : -1;
      angles[i] += dir * (speed * 0.34 + 3.1);
      const margin = 52 + 270 * 4 * g * (1 - g);
      poses.push({
        position: [
          Math.max(margin, Math.min(1440 - margin, x * (1 - g) + (720 + target[i] * 2.8) * g)),
          y * (1 - g) + (540 + 39 * 2.8) * g,
        ],
        angle: angles[i] * (1 - g),
        scale: (1.05 + Math.min(0.65, speed / 170)) * (1 - g) + (194 / 54) * 2.8 * g,
      });
    }
    letters.push(poses);
  }
  return letters;
}

export function buildChoreography(): Choreography {
  const frames = baseChoreography();
  const impacts: Impact[] = [];
  const impactSpecs: readonly [number, Vec2, Vec2][] = [
    [172, [1045, 592], [0.65, 0.6]],
    [177, [767, 659], [0.0, 1.0]],
    [182, [425, 671], [-0.75, 0.65]],
    [188, [340, 487], [-0.91, -0.41]],
    [312, [1080, 575], [0.45, 0.9]],
    [318, [400, 878], [-0.9, -0.1]],
  ];
  for (let s = 0; s < impactSpecs.length; s++) {
    const [at, desired, direction] = impactSpecs[s];
    const prevIcon = impacts.length > 0 ? impacts[impacts.length - 1].icon : -1;
    let best: ObjectPose | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let j = 0; j < frames[at].length; j++) {
      const o = frames[at][j];
      if (o.icon === prevIcon) continue;
      const x = 720 + (o.center[0] * 1250) / o.center[2];
      const y = 540 + (o.center[1] * 1250) / o.center[2];
      const dist = (x - desired[0]) ** 2 + (y - desired[1]) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = o;
      }
    }
    if (best !== null) {
      impacts.push({
        at,
        icon: best.icon,
        direction,
        position: desired,
        approach: [
          ((desired[0] - 720) * best.center[2]) / 1250 - best.center[0],
          ((desired[1] - 540) * best.center[2]) / 1250 - best.center[1],
        ],
      });
    }
  }

  const response: readonly Keyframe[] = [
    { start: 0, end: 0.083333, from: 0, to: 1, ease: EASE_OUT },
    { start: 0.083333, from: 1, to: 0, ease: springEase(1, 190, 14) },
  ];
  const approach: readonly Keyframe[] = [
    { start: 0, end: 0.125, from: 0, to: 1, ease: EASE_IN_OUT },
    { start: 0.125, end: 0.75, from: 1, to: 0, ease: EASE_OUT },
  ];

  for (let index = 0; index < frames.length; index++) {
    const objects = frames[index];
    for (let j = 0; j < objects.length; j++) {
      const object = objects[j];
      const center: Vec3 = [object.center[0], object.center[1], object.center[2]];
      const angles: Vec3 = [object.angles[0], object.angles[1], object.angles[2]];
      let heat = object.heat;
      let soot = 0;
      for (let h = 0; h < impacts.length; h++) {
        const hit = impacts[h];
        if (hit.icon !== object.icon || index + 3 < hit.at || index > hit.at + 25) continue;
        const arrive = evalTimeline((index + 3 - hit.at) / 24, approach);
        center[0] += hit.approach[0] * arrive;
        center[1] += hit.approach[1] * arrive;
        if (index < hit.at) continue;
        const elapsed = index - hit.at;
        const kick = evalTimeline(elapsed / 24, response);
        center[0] += hit.direction[0] * 98 * kick;
        center[1] += hit.direction[1] * 72 * kick;
        center[2] -= 85 * kick;
        angles[0] += kick * 0.84;
        angles[2] += kick * hit.direction[0] * 0.43;
        heat = Math.max(heat, Math.max(0, 1 - elapsed / 5) * 0.83);
        const sIn = Math.max(0, Math.min(1, (elapsed - 3) / 4));
        const sOut = Math.max(0, 1 - Math.max(0, elapsed - 11) / 12);
        soot = Math.max(soot, sIn * sOut * 0.92);
      }
      const pixels = object.pixels;
      const next = createObject(object.icon, center, object.size, angles, heat);
      next.soot = soot;
      next.pixels = pixels;
      objects[j] = next;
    }
    objects.sort((a, b) => b.center[2] - a.center[2]);
  }

  const arrival: readonly Keyframe[] = [{ start: 0, end: 0.208333, from: 0, to: 1, ease: bezier(0.12, 0.9, 0.22, 1) }];
  const push: readonly Keyframe[] = [
    { start: 0.208333, end: 0.583333, from: 0, to: 0.25, ease: EASE_LINEAR },
    { start: 0.583333, end: 0.875, from: 0.25, to: 1, ease: EASE_IN },
  ];
  const yawCurve: readonly Keyframe[] = [
    { start: 0, end: 0.166667, from: -0.85, to: -0.28, ease: bezier(0.16, 1, 0.3, 1) },
    { start: 0.166667, end: 0.833333, from: -0.28, to: 0.4, ease: EASE_IN_OUT },
  ];
  const spinCurve: readonly Keyframe[] = [{ start: 0, end: 0.875, from: -0.38, to: 2.95, ease: EASE_LINEAR }];

  const buildCard = (feeling: boolean): HeroExposure[] => {
    const count = feeling ? 21 : 20;
    const out: HeroExposure[] = [];
    for (let index = 0; index < count; index++) {
      const t = index / 24;
      const entry = evalTimeline(t, arrival);
      const p = evalTimeline(t, push);
      const y = evalTimeline(t, yawCurve);
      const obj = createObject(
        feeling ? 4 : 0,
        [442 - 720 - (1 - entry) * 74, -9 + (1 - entry) * 68, 1250 - p * 70],
        (feeling ? 555 : 530) * (0.82 + entry * 0.18),
        [feeling ? y * 0.6 : y, 0.16 - p * 0.2, feeling ? evalTimeline(t, spinCurve) : -0.15 + entry * 0.05 + p * 0.13],
        0,
      );
      out.push({ object: obj, titleOpacity: 1 });
    }
    return out;
  };

  const heroes = {
    code: buildCard(false),
    motion: buildMotionExposures(),
    feeling: buildCard(true),
  };

  const groups: readonly [HeroExposure[], boolean, RingExcursion][] = [
    [heroes.code, false, EXCURSIONS[0]],
    [heroes.motion, false, EXCURSIONS[1]],
    [heroes.feeling, true, EXCURSIONS[2]],
  ];

  for (let g = 0; g < groups.length; g++) {
    const [exposures, keepSpinning, schedule] = groups[g];
    const poses = exposures.map((e) => cloneObject(e.object));
    ringExcursion(frames, poses, schedule, keepSpinning);
    const arrSec = (schedule.arrival - schedule.start) / 24;
    const exitSec = (schedule.returnStart - schedule.start) / 24;
    const caption: readonly Keyframe[] = [
      { start: arrSec - 2 / 24, end: arrSec, from: 0, to: 1, ease: EASE_OUT },
      { start: exitSec, end: exitSec + 3 / 24, from: 1, to: 0, ease: EASE_IN_OUT },
    ];
    for (let i = 0; i < exposures.length; i++) {
      exposures[i].object = poses[i];
      exposures[i].titleOpacity = evalTimeline(i / 24, caption);
    }
  }

  return {
    objects: frames,
    impacts,
    heroes,
    flight: buildFlight(),
  };
}
