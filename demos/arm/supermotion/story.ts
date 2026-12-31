import type { Camera3D } from "supermotion";
import {
  DEG2RAD,
  OPEN,
  TAU,
  type Joints,
  type Mat4,
  type Quat,
  type Vec3,
  clamp,
  direction,
  eyePos,
  flange,
  frameQuat,
  hash,
  jointsAdd,
  jointsLerp,
  looking,
  mat4Decompose,
  mat4FromQuatTranslation,
  mat4FromTranslation,
  mat4InvRigid,
  mat4Mul,
  mat4TransformPoint,
  linearToSrgb,
  noise1d,
  progress,
  srgbToLinear,
  quatFromAxisAngle,
  quatFromMat3Cols,
  quatFromScaledAxis,
  quatInv,
  quatMul,
  quatNorm,
  quatRotateVec3,
  quatSlerp,
  quatToScaledAxis,
  smoothstep,
  solveIK,
  tip,
  toolDown,
  v3Add,
  v3Cross,
  v3Dot,
  v3Len,
  v3Lerp,
  v3Norm,
  v3Scale,
  v3Sub,
} from "./math3d";

export const WORD = "fframes";
export const WORD_Z = 1.25;
export const RACK_Z = -1.3;
export const FPS = 60;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const GUILTY_CAMERA: Vec3 = [0.55, 1.32, 3.25];
export const FINAL_CAMERA: Vec3 = [0.0, 1.25, 7.2];
export const HELLO_CAMERA: Vec3 = [3.2, 1.25, 4.9];

export type EaseSpec =
  | { kind: "smooth" }
  | { kind: "out" }
  | { kind: "in" }
  | { kind: "outBack"; s: number }
  | { kind: "inBack"; s: number };

const EASE_SMOOTH: EaseSpec = { kind: "smooth" };
const EASE_OUT: EaseSpec = { kind: "out" };
const EASE_IN: EaseSpec = { kind: "in" };
const easeOutBack = (s: number): EaseSpec => ({ kind: "outBack", s });
const easeInBack = (s: number): EaseSpec => ({ kind: "inBack", s });

function applyEase(ease: EaseSpec, raw: number): number {
  const x = clamp(raw, 0, 1);
  switch (ease.kind) {
    case "smooth":
      return x * x * x * (x * (x * 6 - 15) + 10);
    case "out":
      return 1 - Math.pow(1 - x, 3);
    case "in":
      return x * x * x;
    case "outBack":
      return 1 + (ease.s + 1) * Math.pow(x - 1, 3) + ease.s * Math.pow(x - 1, 2);
    case "inBack":
      return (ease.s + 1) * x * x * x - ease.s * x * x;
  }
}

export type ArmKey = {
  t: number;
  q: Joints;
  gap: number;
  ease: EaseSpec;
  alive: number;
};

export type ArmState = {
  q: Joints;
  gap: number;
};

export type Aabb = {
  min: Vec3;
  max: Vec3;
};

export function aabbCenter(b: Aabb): Vec3 {
  return [(b.min[0] + b.max[0]) * 0.5, (b.min[1] + b.max[1]) * 0.5, (b.min[2] + b.max[2]) * 0.5];
}

function aabbCorners(b: Aabb): Vec3[] {
  const out: Vec3[] = [];
  for (const x of [b.min[0], b.max[0]]) {
    for (const y of [b.min[1], b.max[1]]) {
      for (const z of [b.min[2], b.max[2]]) {
        out.push([x, y, z]);
      }
    }
  }
  return out;
}

export type LetterPhase =
  | { kind: "still"; m: Mat4 }
  | { kind: "carried"; rel: Mat4 }
  | { kind: "falling"; idx: number };

export type FallSim = {
  start: number;
  frames: Mat4[];
  impacts: [number, number][];
};

const FALL_RATE = 480;

export function fallAt(fall: FallSim, t: number): Mat4 {
  const x = Math.max(0, (t - fall.start) * FALL_RATE);
  const i = Math.min(Math.floor(x), fall.frames.length - 1);
  const j = Math.min(i + 1, fall.frames.length - 1);
  const f = clamp(x - i, 0, 1);
  const a = mat4Decompose(fall.frames[i]);
  const b = mat4Decompose(fall.frames[j]);
  return mat4FromQuatTranslation(quatSlerp(a.rot, b.rot, f), v3Lerp(a.pos, b.pos, f));
}

export function fallEnd(fall: FallSim): number {
  return fall.start + fall.frames.length / FALL_RATE;
}

export type LetterData = {
  ch: string;
  bounds: Aabb;
  rack: Mat4;
  slot: Mat4;
  top: Vec3;
  stemCenter: Vec3;
  stemHalf: number;
  phases: [number, LetterPhase][];
};

export type SoundEvent = {
  t: number;
  file: string;
  gainDb: number;
};

export type LogLine = {
  t: number;
  text: string;
  alert: boolean;
};

export type Beats = {
  lights: number;
  wake: number;
  work: number;
  drop: number;
  recover: number;
  finish: number;
  tada: number;
  end: number;
};

export type StoryData = {
  keys: ArmKey[];
  letters: LetterData[];
  falls: FallSim[];
  sounds: SoundEvent[];
  log: LogLine[];
  blinks: number[];
  beats: Beats;
  dropped: number;
  duration: number;
};

export type Expression = {
  ring: number;
  status: number;
  eye: number;
  lid: number;
  beam: number;
};

type GlyphMetric = {
  ch: string;
  originX: number;
  advance: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  topX: number;
  topY: number;
  stem: { cx: number; cy: number; half: number };
};

const GLYPH_METRICS: GlyphMetric[] = [
  { ch: "f", originX: 0, advance: 0.27658, minX: 0.00664, maxX: 0.26961, minY: 0, maxY: 0.51266, topX: 0.20416, topY: 0.47766, stem: { cx: 0.12684, cy: 0.16405, half: 0.05744 } },
  { ch: "f", originX: 0.27658, advance: 0.27658, minX: 0.00664, maxX: 0.26961, minY: 0, maxY: 0.51266, topX: 0.20416, topY: 0.47766, stem: { cx: 0.12684, cy: 0.16405, half: 0.05744 } },
  { ch: "r", originX: 0.55316, advance: 0.28156, minX: 0.03686, maxX: 0.27127, minY: 0, maxY: 0.37055, topX: 0.22609, topY: 0.33555, stem: { cx: 0.09463, cy: 0.11858, half: 0.05777 } },
  { ch: "a", originX: 0.83473, advance: 0.39678, minX: 0.01959, maxX: 0.35992, minY: -0.00664, maxY: 0.37188, topX: 0.20598, topY: 0.33688, stem: { cx: 0.30174, cy: 0.11448, half: 0.05819 } },
  { ch: "m", originX: 1.2315, advance: 0.62654, minX: 0.03686, maxX: 0.58969, minY: 0, maxY: 0.37221, topX: 0.34631, topY: 0.33721, stem: { cx: 0.53208, cy: 0.11911, half: 0.05761 } },
  { ch: "e", originX: 1.85805, advance: 0.40408, minX: 0.02258, maxX: 0.38316, minY: -0.0073, maxY: 0.37188, topX: 0.2152, topY: 0.33688, stem: { cx: 0.27715, cy: 0.11403, half: 0.00212 } },
  { ch: "s", originX: 2.26213, advance: 0.38482, minX: 0.02025, maxX: 0.3649, minY: -0.0073, maxY: 0.37188, topX: 0.19576, topY: 0.33688, stem: { cx: 0.305, cy: 0.11403, half: 0.05976 } },
];

export function sampleTrack(keys: ArmKey[], t: number): ArmState {
  let lo = 0;
  let hi = keys.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].t <= t) lo = mid + 1;
    else hi = mid;
  }
  let q: Joints;
  let gap: number;
  let alive: number;
  if (lo === 0) {
    q = keys[0].q;
    gap = keys[0].gap;
    alive = keys[0].alive;
  } else if (lo >= keys.length) {
    const l = keys[keys.length - 1];
    q = l.q;
    gap = l.gap;
    alive = l.alive;
  } else {
    const a = keys[lo - 1];
    const b = keys[lo];
    const s = (t - a.t) / Math.max(b.t - a.t, 1e-6);
    const x = applyEase(b.ease, s);
    const lin = clamp(s, 0, 1);
    q = jointsLerp(a.q, b.q, x);
    gap = a.gap + (b.gap - a.gap) * x;
    alive = a.alive + (b.alive - a.alive) * lin;
  }
  const idle: Joints = [
    0.035 * Math.sin(t * 1.3) * alive,
    0.03 * Math.sin(t * 1.7 + 1.0) * alive,
    0.04 * Math.sin(t * 2.1 + 2.0) * alive,
    0.05 * Math.sin(t * 0.9 + 3.0) * alive,
    0.07 * Math.sin(t * 1.1 + 0.5) * alive,
    0.04 * Math.sin(t * 0.7 + 1.5) * alive,
  ];
  return { q: jointsAdd(q, idle), gap };
}

export function letterPhaseAt(letter: LetterData, t: number): LetterPhase {
  let lo = 0;
  let hi = letter.phases.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (letter.phases[mid][0] <= t) lo = mid + 1;
    else hi = mid;
  }
  return letter.phases[Math.max(0, lo - 1)][1];
}

export function letterWorldAt(letter: LetterData, t: number, keys: ArmKey[], falls: FallSim[]): Mat4 {
  const p = letterPhaseAt(letter, t);
  if (p.kind === "still") return p.m;
  if (p.kind === "carried") return mat4Mul(tip(sampleTrack(keys, t).q), p.rel);
  return fallAt(falls[p.idx], t);
}

function mat4Equal(a: Mat4, b: Mat4): boolean {
  for (let i = 0; i < 16; i++) {
    if (Math.abs(a[i] - b[i]) > 1e-5) return false;
  }
  return true;
}

function simulateFall(start: number, m0: Mat4, v0: Vec3, w0: Vec3, bounds: Aabb): FallSim {
  const corners = aabbCorners(bounds);
  const d0 = mat4Decompose(m0);
  let rot: Quat = d0.rot;
  let pos: Vec3 = [d0.pos[0], d0.pos[1], d0.pos[2]];
  let v: Vec3 = [v0[0], v0[1], v0[2]];
  let w: Vec3 = [w0[0], w0[1], w0[2]];
  const dt = 1 / FALL_RATE;
  const frames: Mat4[] = [];
  const impacts: [number, number][] = [];
  let t = 0;
  let settling: { since: number; fromRot: Quat; fromPos: Vec3 } | null = null;
  while (true) {
    frames.push(mat4FromQuatTranslation(rot, pos));
    if (settling !== null) {
      const x = Math.min((t - settling.since) / 0.45, 1);
      const up = quatRotateVec3(rot, [0, 1, 0]);
      const heading = v3Norm([up[0], 0, up[2]], [0, 0, -1]);
      const targetRot = quatFromMat3Cols(v3Norm(v3Cross(heading, [0, 1, 0]), [1, 0, 0]), heading, [0, 1, 0]);
      const e = 1 - Math.pow(1 - x, 3);
      rot = quatSlerp(settling.fromRot, targetRot, e);
      const slide = v3Add(settling.fromPos, v3Scale(v, 0.12 * e));
      let lowest = Infinity;
      for (const c of corners) {
        const cy = quatRotateVec3(rot, c)[1];
        if (cy < lowest) lowest = cy;
      }
      pos = [slide[0], -lowest + (1 - e) * 0.03 * Math.abs(Math.sin(x * 20)), slide[2]];
      if (x >= 1) {
        frames.push(mat4FromQuatTranslation(rot, pos));
        break;
      }
    } else {
      v = [v[0], v[1] - 9.81 * dt, v[2]];
      pos = v3Add(pos, v3Scale(v, dt));
      rot = quatNorm(quatMul(quatFromScaledAxis(v3Scale(w, dt)), rot));
      let lowest = Infinity;
      for (const c of corners) {
        const cy = quatRotateVec3(rot, c)[1] + pos[1];
        if (cy < lowest) lowest = cy;
      }
      if (lowest < 0 && v[1] < 0) {
        pos = [pos[0], pos[1] - lowest, pos[2]];
        impacts.push([start + t, -v[1]]);
        v = [v[0] * 0.55, -v[1] * 0.32, v[2] * 0.55];
        w = v3Add(v3Scale(w, 0.45), [v[2] * 3, 0, -v[0] * 3]);
        if (impacts.length >= 2 || v[1] < 0.7) {
          settling = { since: t, fromRot: rot, fromPos: pos };
        }
      }
    }
    t += dt;
    if (t > 4) break;
  }
  return { start, frames, impacts };
}

class Director {
  keys: ArmKey[] = [];
  t = 0;

  constructor(initial: ArmKey) {
    this.keys.push(initial);
    this.t = initial.t;
  }

  last(): ArmKey {
    return this.keys[this.keys.length - 1];
  }

  key(dt: number, q: Joints, gap: number, ease: EaseSpec, alive: number): void {
    this.t += dt;
    this.keys.push({ t: this.t, q, gap, ease, alive });
  }

  pose(dt: number, tipPos: Vec3, rotation: Quat, gap: number, ease: EaseSpec, alive: number): Joints {
    const q = solveIK(tipPos, rotation, this.last().q);
    this.key(dt, q, gap, ease, alive);
    return q;
  }

  look(dt: number, at: Vec3, target: Vec3, roll: number, ease: EaseSpec, alive: number): Joints {
    return this.pose(dt, at, looking(v3Sub(target, at), roll), this.last().gap, ease, alive);
  }

  hold(dt: number, alive: number): void {
    const k = this.last();
    this.key(dt, k.q, k.gap, EASE_SMOOTH, alive);
  }

  gap(dt: number, gapVal: number): void {
    const k = this.last();
    this.key(dt, k.q, gapVal, EASE_OUT, 0);
  }

  joints(dt: number, offsets: Joints, ease: EaseSpec, alive: number): void {
    const k = this.last();
    this.key(dt, jointsAdd(k.q, offsets), k.gap, ease, alive);
  }
}

function buildStory(): StoryData {
  const TRACKING = 0.035;
  const DEPTH = 0.1;
  const count = GLYPH_METRICS.length;
  const lastG = GLYPH_METRICS[count - 1];
  const wordWidth = lastG.originX + lastG.advance + TRACKING * (count - 1);
  const rackOrder = [4, 1, 6, 0, 3, 5, 2];

  const letters: LetterData[] = GLYPH_METRICS.map((g, i) => {
    const bounds: Aabb = {
      min: [g.minX, g.minY, -DEPTH * 0.5],
      max: [g.maxX, g.maxY, DEPTH * 0.5],
    };
    const center = aabbCenter(bounds);
    const slotIdx = rackOrder.indexOf(i);
    const rackX = -1.56 + slotIdx * 0.52 - center[0];
    const rack = mat4FromTranslation([rackX, 0.02, RACK_Z]);
    const slot = mat4FromTranslation([g.originX + i * TRACKING - wordWidth * 0.5, 0, WORD_Z]);
    return {
      ch: g.ch,
      bounds,
      rack,
      slot,
      top: [g.topX, g.topY, 0],
      stemCenter: [g.stem.cx, g.stem.cy, 0],
      stemHalf: g.stem.half,
      phases: [[0, { kind: "still", m: rack }]],
    };
  });

  const sounds: SoundEvent[] = [];
  const log: LogLine[] = [];
  const blinks: number[] = [];
  const falls: FallSim[] = [];
  const beats: Beats = { lights: 0, wake: 0, work: 0, drop: 0, recover: 0, finish: 0, tada: 0, end: 0 };

  const pushSound = (t: number, file: string, gainDb: number) => {
    sounds.push({ t, file, gainDb });
  };
  const say = (t: number, text: string, alert: boolean) => {
    log.push({ t, text, alert });
  };

  const asleepTip: Vec3 = [0.05, 0.24, 0.95];
  const asleep = solveIK(asleepTip, looking([0.05, -1, 0.45], 0.25), [0, 0.4, 1, 0, 0.8, 0]);
  const d = new Director({ t: 0, q: asleep, gap: 0.03, ease: EASE_SMOOTH, alive: 0.15 });

  beats.wake = 0.8;
  pushSound(0.75, "boot.wav", -16);
  say(0.8, "BOOT  OD-ARM 7.2 ...... OK", false);
  d.hold(2.0, 0.15);

  d.look(0.9, [0.1, 0.62, 0.95], [0.2, 0, 2.2], 0.15, easeInBack(0.4), 0.3);
  d.joints(0.35, [0, 0.08, 0.1, 0, 0.25, 0], EASE_SMOOTH, 0.2);
  blinks.push(d.t + 0.1);
  pushSound(d.t + 0.1, "blink.wav", -16);
  d.look(0.75, [0, 2.15, 0.55], [0, 3.5, 1.4], 0, easeOutBack(1.6), 0);
  beats.lights = d.t - 0.2;
  pushSound(beats.lights, "lights.wav", -4);
  d.gap(0.2, OPEN);
  d.look(0.55, [0.25, 1.35, 1.05], HELLO_CAMERA, 0.35, easeOutBack(1.2), 0.5);
  pushSound(d.t - 0.2, "curious.wav", -15);
  say(d.t - 0.2, "VISION ONLINE  FACE DETECTED", false);
  d.look(0.25, [0.25, 1.35, 1.05], HELLO_CAMERA, -0.25, EASE_SMOOTH, 0.4);
  blinks.push(d.t);
  pushSound(d.t, "blink.wav", -16);
  d.hold(0.3, 0.6);

  const rackCenter: Vec3 = [0, 0.3, RACK_Z];
  d.look(0.45, [-0.2, 1.4, -0.35], rackCenter, 0, EASE_SMOOTH, 0.3);
  d.look(0.2, [0.2, 1.4, 0.7], HELLO_CAMERA, 0.2, EASE_OUT, 0.2);
  d.look(0.3, [-0.15, 1.45, -0.4], rackCenter, -0.1, easeOutBack(1.3), 0.3);
  pushSound(d.t, "happy.wav", -16);
  say(d.t, 'TASK  SPELL "fframes"', false);
  d.hold(0.25, 0.5);
  beats.work = d.t;

  const carry = 0.68;
  const rot = toolDown([0, 0, 1]);

  const pickPlace = (i: number, pace: number, flourish: boolean): number => {
    const l = letters[i];
    const grab = mat4TransformPoint(l.rack, l.top);
    const place = mat4TransformPoint(l.slot, l.top);
    d.pose(0.62 * pace, [grab[0], grab[1] + carry, grab[2]], rot, OPEN, EASE_SMOOTH, 0);
    d.pose(0.24 * pace, grab, rot, OPEN, EASE_SMOOTH, 0);
    d.gap(0.12 * pace, 0.057);
    const tGrab = d.t - 0.04 * pace;
    pushSound(tGrab - 0.05, "grip.wav", -10);
    const tipMat = tip(sampleTrack(d.keys, tGrab).q);
    const rel = mat4Mul(mat4InvRigid(tipMat), l.rack);
    l.phases.push([tGrab, { kind: "carried", rel }]);
    d.pose(0.24 * pace, [grab[0], grab[1] + carry, grab[2]], rot, 0.057, easeOutBack(0.6), 0);
    pushSound(d.t, "whoosh.wav", -16);
    d.pose(
      0.62 * pace,
      [place[0], place[1] + carry, place[2]],
      rot,
      0.057,
      flourish ? easeOutBack(1.0) : EASE_SMOOTH,
      0,
    );
    d.pose(0.24 * pace, place, rot, 0.057, EASE_IN, 0);
    const tPlace = d.t;
    l.phases.push([tPlace, { kind: "still", m: l.slot }]);
    pushSound(tPlace, "place.wav", -5);
    d.gap(0.1 * pace, OPEN);
    d.pose(0.22 * pace, [place[0], place[1] + 0.35, place[2]], rot, OPEN, EASE_OUT, 0.2);
    return tPlace;
  };

  say(pickPlace(0, 1.05, false), "PLACE  f ............. OK", false);
  say(pickPlace(1, 0.8, false), "PLACE  f ............. OK", false);
  say(pickPlace(2, 0.68, true), "PLACE  r ............. OK", false);
  d.joints(0.12, [0, 0, 0, 0, 0, 0.5], EASE_OUT, 0);
  d.joints(0.12, [0, 0, 0, 0, 0, -1.0], EASE_SMOOTH, 0);
  d.joints(0.14, [0, 0, 0, 0, 0, 0.5], easeOutBack(1.0), 0);
  pushSound(d.t, "happy.wav", -16);

  const aIdx = 3;
  const la = letters[aIdx];
  const grabA = mat4TransformPoint(la.rack, la.top);
  d.pose(0.5, [grabA[0], grabA[1] + carry, grabA[2]], rot, OPEN, EASE_SMOOTH, 0);
  d.pose(0.2, grabA, rot, OPEN, EASE_SMOOTH, 0);
  d.gap(0.1, 0.057);
  const tGrabA = d.t - 0.03;
  pushSound(tGrabA - 0.05, "grip.wav", -10);
  const relA = mat4Mul(mat4InvRigid(tip(sampleTrack(d.keys, tGrabA).q)), la.rack);
  la.phases.push([tGrabA, { kind: "carried", rel: relA }]);
  say(d.t, "PLACE  a  WITH STYLE", false);
  d.pose(0.3, [grabA[0], grabA[1] + 1.05, grabA[2] + 0.25], rot, 0.057, easeOutBack(0.8), 0);
  d.joints(0.25, [0.12, -0.1, -0.1, 0, 0, -0.6], EASE_SMOOTH, 0);
  const swingFrom = d.t;
  const targetAbove = v3Add(mat4TransformPoint(la.slot, la.top), [0, carry, 0]);
  const qSwing = solveIK(v3Add(targetAbove, [0.25, 0.25, 0]), rot, d.last().q);
  qSwing[5] += TAU * 1.5;
  d.key(0.95, qSwing, 0.057, easeInBack(0.25), 0);
  pushSound(swingFrom + 0.15, "whoosh.wav", -16);

  const tDrop = swingFrom + 0.62;
  beats.drop = tDrop;
  const dt = 1 / 240;
  const atMat = (t: number) => mat4Mul(tip(sampleTrack(d.keys, t).q), relA);
  const m0 = atMat(tDrop);
  const ma = atMat(tDrop - dt);
  const mb = atMat(tDrop + dt);
  const vRaw = v3Scale(v3Sub([mb[12], mb[13], mb[14]], [ma[12], ma[13], ma[14]]), 1 / (2 * dt));
  const ra = mat4Decompose(ma).rot;
  const rb = mat4Decompose(mb).rot;
  const w0 = v3Scale(quatToScaledAxis(quatMul(rb, quatInv(ra))), 1 / (2 * dt));
  const landing: Vec3 = [1.3, 0, 0.4];
  const p0: Vec3 = [m0[12], m0[13], m0[14]];
  const vy = clamp(vRaw[1], -0.5, 1.5);
  const flight = (vy + Math.sqrt(vy * vy + 2 * 9.81 * p0[1])) / 9.81;
  const reach = v3Scale(v3Sub(landing, p0), 0.85 / flight);
  const v0: Vec3 = [reach[0], vy, reach[2]];
  const fall = simulateFall(tDrop, m0, v0, v3Scale(w0, 0.6), la.bounds);
  const lying = fall.frames[fall.frames.length - 1];
  for (const [impT, speed] of fall.impacts) {
    pushSound(impT, "clatter.wav", -14 + 4 * Math.min(speed, 4));
  }
  const fEnd = fallEnd(fall);
  falls.push(fall);
  la.phases.push([tDrop, { kind: "falling", idx: 0 }]);
  la.phases.push([fEnd, { kind: "still", m: lying }]);
  pushSound(tDrop, "scratch.wav", -4);
  say(tDrop + 0.05, "ERR 0x7A  GRIP LOST", true);
  pushSound(tDrop - 0.05, "grip.wav", -10);

  d.gap(0.15, OPEN);
  d.hold(0.55, 0);
  const letterAt = mat4TransformPoint(lying, aabbCenter(la.bounds));
  const headTip = tip(d.last().q);
  const headPos: Vec3 = [headTip[12], headTip[13], headTip[14]];
  d.look(0.8, [headPos[0], headPos[1] - 0.1, headPos[2]], letterAt, 0.2, EASE_SMOOTH, 0.1);
  pushSound(d.t - 0.1, "uhoh.wav", -13);
  say(d.t, "STATUS  NOBODY SAW THAT", false);
  d.hold(0.5, 0.2);

  const guilty: Vec3 = [0.3, 1.3, 1.25];
  d.look(0.7, guilty, GUILTY_CAMERA, -0.25, EASE_SMOOTH, 0);
  blinks.push(d.t + 0.5);
  pushSound(d.t + 0.5, "blink.wav", -16);
  d.hold(1.0, 0.3);
  d.look(0.16, guilty, letterAt, 0.1, EASE_OUT, 0);
  d.hold(0.18, 0);
  d.look(0.16, guilty, GUILTY_CAMERA, -0.2, EASE_OUT, 0);
  d.hold(0.35, 0.2);
  blinks.push(d.t - 0.1);
  say(d.t, "SOMEBODY SAW THAT", true);
  d.joints(0.75, [0, 0.18, 0.28, 0, 0.45, 0], EASE_SMOOTH, 0);
  pushSound(d.t - 0.6, "sigh.wav", -14);
  d.hold(0.35, 0.2);
  beats.recover = d.t;

  say(d.t, "RETRY  a  (CAREFULLY)", false);
  const stemWorld = mat4TransformPoint(lying, la.stemCenter);
  const lyingRot = mat4Decompose(lying).rot;
  const grabRot = quatMul(lyingRot, frameQuat([1, 0, 0], [0, 0, -1]));
  d.look(0.75, [stemWorld[0], stemWorld[1] + 0.55, stemWorld[2] + 0.25], stemWorld, 0.3, EASE_SMOOTH, 0.1);
  d.hold(0.3, 0.2);
  d.pose(0.6, [stemWorld[0], stemWorld[1] + 0.3, stemWorld[2]], grabRot, OPEN, EASE_SMOOTH, 0);
  d.pose(0.45, stemWorld, grabRot, OPEN, EASE_SMOOTH, 0);
  const stemGap = la.stemHalf + 0.007;
  d.gap(0.2, stemGap);
  const tRegrab = d.t - 0.05;
  pushSound(tRegrab - 0.05, "grip.wav", -10);
  const rel2 = mat4Mul(mat4InvRigid(tip(sampleTrack(d.keys, tRegrab).q)), lying);
  la.phases.push([tRegrab, { kind: "carried", rel: rel2 }]);
  d.pose(0.55, [stemWorld[0], stemWorld[1] + 0.4, stemWorld[2]], grabRot, stemGap, EASE_SMOOTH, 0);
  const slotTip = mat4Mul(la.slot, mat4InvRigid(rel2));
  const { pos: slotPos, rot: slotRot } = mat4Decompose(slotTip);
  d.pose(1.0, [slotPos[0], slotPos[1] + 0.35, slotPos[2]], slotRot, stemGap, EASE_SMOOTH, 0);
  d.pose(0.5, slotPos, slotRot, stemGap, EASE_SMOOTH, 0);
  const tPlaceA = d.t;
  la.phases.push([tPlaceA, { kind: "still", m: la.slot }]);
  pushSound(tPlaceA, "place.wav", -5);
  say(tPlaceA, "PLACE  a ............. OK", false);
  d.gap(0.12, OPEN);
  const back = quatRotateVec3(slotRot, [0, 0, -1]);
  d.pose(0.35, v3Add(slotPos, [back[0] * 0.2, back[1] * 0.2 + 0.05, back[2] * 0.2]), slotRot, OPEN, EASE_OUT, 0);

  const topA = mat4TransformPoint(la.slot, la.top);
  d.pose(0.45, [topA[0], topA[1] + 0.16, topA[2]], rot, 0.03, EASE_SMOOTH, 0);
  for (let k = 0; k < 2; k++) {
    d.pose(0.1, [topA[0], topA[1] + 0.05, topA[2]], rot, 0.03, EASE_IN, 0);
    pushSound(d.t, "pat.wav", -9);
    d.pose(0.14, [topA[0], topA[1] + 0.16, topA[2]], rot, 0.03, EASE_OUT, 0);
  }
  d.joints(0.25, [0, -0.05, -0.05, 0, -0.3, 0], easeOutBack(1.5), 0.3);
  pushSound(d.t - 0.1, "happy.wav", -16);
  beats.finish = d.t;

  const restSpecs: [number, number, string][] = [
    [4, 0.62, "PLACE  m ............. OK"],
    [5, 0.58, "PLACE  e ............. OK"],
    [6, 0.56, "PLACE  s ............. OK"],
  ];
  for (const [idx, pace, msg] of restSpecs) {
    say(pickPlace(idx, pace, false), msg, false);
  }
  say(d.t + 0.1, "TASK COMPLETE  1 INCIDENT", false);

  const wordCenter: Vec3 = [0, 0.25, WORD_Z];
  d.look(0.7, [0, 1.55, 0.55], wordCenter, 0, EASE_SMOOTH, 0.3);
  d.hold(0.5, 0.5);
  d.look(0.5, [0, 1.5, 0.75], FINAL_CAMERA, 0.25, easeOutBack(1.2), 0.3);
  pushSound(d.t - 0.1, "proud.wav", -15);
  d.hold(0.35, 0.4);
  d.joints(0.45, [0, 0.22, 0.3, 0, 0.65, 0], EASE_SMOOTH, 0);
  d.hold(0.25, 0);
  d.joints(0.4, [0, -0.24, -0.32, 0, -0.7, 0], easeOutBack(1.3), 0.2);
  beats.tada = d.t;
  pushSound(d.t, "tada.wav", -14);
  say(d.t, "HUMILITY  NOT FOUND", false);
  for (let k = 0; k < 2; k++) {
    d.gap(0.09, 0.02);
    d.gap(0.09, OPEN);
  }
  blinks.push(d.t + 0.2);
  d.hold(1.7, 0.6);
  beats.end = d.t;

  sounds.sort((a, b) => a.t - b.t);
  return {
    keys: d.keys,
    letters,
    falls,
    sounds,
    log,
    blinks,
    beats,
    dropped: aIdx,
    duration: beats.end + 0.6,
  };
}

export const STORY = buildStory();

export function placedTime(i: number): number {
  const letter = STORY.letters[i];
  for (let k = letter.phases.length - 1; k >= 0; k--) {
    const [pt, p] = letter.phases[k];
    if (p.kind === "still" && mat4Equal(p.m, letter.slot)) return pt;
  }
  return 0;
}

export const SHOW_OFF_T = placedTime(2) + 0.45;
export const REACTION_T = STORY.beats.drop + 1.25;
export const R_START_T = placedTime(2) - 1.2;
export const LAST_PLACED_T = placedTime(6);

export function lightsLevel(t: number): number {
  const on = STORY.beats.lights;
  if (t < on) return 0;
  const x = t - on;
  if (x < 0.35) {
    const flick = [0, 0.06, 0.12, 0.2, 0.27];
    let count = 0;
    for (const f of flick) {
      if (x >= f) count++;
    }
    return count % 2 === 1 ? 0.75 : 0.08;
  }
  return smoothstep(0.35, 0.6, x) * 0.25 + 0.75;
}

export function lidAt(t: number): number {
  const awake = smoothstep(STORY.beats.wake + 0.6, STORY.beats.wake + 1.0, t);
  let blink = 0;
  for (const b of STORY.blinks) {
    const v = 1 - smoothstep(0, 0.07, Math.abs(t - b));
    if (v > blink) blink = v;
  }
  return awake * (1 - blink);
}

export function carryingAt(t: number): boolean {
  for (const l of STORY.letters) {
    if (letterPhaseAt(l, t).kind === "carried") return true;
  }
  return false;
}

export function placedCountAt(t: number): number {
  let n = 0;
  for (const l of STORY.letters) {
    const p = letterPhaseAt(l, t);
    if (p.kind === "still" && mat4Equal(p.m, l.slot)) n++;
  }
  return n;
}

export function expressionAt(t: number): Expression {
  const wake = STORY.beats.wake;
  const booting = smoothstep(wake, wake + 0.5, t);
  const inFlicker = t >= wake + 0.5 && t < wake + 0.8;
  const flicker = inFlicker && hash(Math.floor((t - wake) * 40) + 5) > 0.5 ? 0.3 : 1;
  const beam = clamp(1 - lightsLevel(t), 0, 1);
  return {
    ring:
      0.8 +
      booting * (2.2 + 0.8 * Math.max(0, Math.sin(t * 2))) +
      3 * smoothstep(STORY.beats.tada, STORY.beats.tada + 0.3, t),
    status: carryingAt(t) ? 7 : 0.5 * booting,
    eye: 7 * smoothstep(wake + 0.5, wake + 0.8, t) * flicker,
    lid: lidAt(t),
    beam,
  };
}

function lagged(t: number, fn: (q: Joints) => Vec3): Vec3 {
  let sx = 0, sy = 0, sz = 0;
  for (let k = 0; k < 5; k++) {
    const p = fn(sampleTrack(STORY.keys, Math.max(0, t - k * 0.05)).q);
    sx += p[0];
    sy += p[1];
    sz += p[2];
  }
  return [sx / 5, sy / 5, sz / 5];
}

function laggedTip(t: number): Vec3 {
  return lagged(t, (q) => {
    const m = tip(q);
    return [m[12], m[13], m[14]];
  });
}

function laggedEye(t: number): Vec3 {
  return lagged(t, eyePos);
}

function orbitCam(target: Vec3, distance: number, azimuthDeg: number, elevationDeg: number, fov: number): Camera3D {
  const az = azimuthDeg * DEG2RAD;
  const el = elevationDeg * DEG2RAD;
  return {
    position: [
      target[0] + Math.sin(az) * Math.cos(el) * distance,
      target[1] + Math.sin(el) * distance,
      target[2] + Math.cos(az) * Math.cos(el) * distance,
    ],
    target,
    fov,
  };
}

function shakeCamera(cam: Camera3D, t: number): Camera3D {
  let amount = 0;
  for (const fall of STORY.falls) {
    for (const [at, speed] of fall.impacts) {
      if (t >= at) amount += 0.35 * speed * Math.exp(-(t - at) * 10);
    }
  }
  if (amount < 1e-3) return cam;
  const yaw = amount * noise1d(1, t * 18) * DEG2RAD;
  const pitch = amount * noise1d(2, t * 18) * DEG2RAD;
  const forward = v3Norm(v3Sub(cam.target, cam.position), [0, 0, -1]);
  const right = v3Norm(v3Cross(forward, [0, 1, 0]), [1, 0, 0]);
  const up = v3Cross(right, forward);
  const turned = quatRotateVec3(quatMul(quatFromAxisAngle(up, yaw), quatFromAxisAngle(right, pitch)), forward);
  return { ...cam, target: v3Add(cam.position, turned) };
}

export function cameraAt(t: number): Camera3D {
  const b = STORY.beats;
  if (t < b.work) {
    const x = progress(t, 0, b.work);
    const eye = laggedEye(t);
    return {
      position: v3Add(HELLO_CAMERA, [0.25 * (1 - x), 0.05 * x, 0.35 * (1 - x)]),
      target: v3Lerp(eye, [0, 0.9, 0.6], 0.35),
      fov: 30,
    };
  }
  if (t < R_START_T) {
    const x = progress(t, b.work, R_START_T);
    const tp = laggedTip(t);
    return orbitCam(v3Lerp([0, 0.75, 0.2], tp, 0.25), 5.4 - 0.4 * x, -42 + 24 * x, 13, 32);
  }
  if (t < SHOW_OFF_T) {
    return {
      position: [1.35, 0.42, 3.15],
      target: [-0.35, 0.33, WORD_Z],
      fov: 30,
    };
  }
  if (t < REACTION_T) {
    const x = progress(t, SHOW_OFF_T, REACTION_T);
    return shakeCamera(
      {
        position: [3.7 - 0.3 * x, 1.75, 4.4 - 0.3 * x],
        target: [-0.25, 0.75, 0.25],
        fov: 36,
      },
      t,
    );
  }
  if (t < b.recover) {
    const eye = laggedEye(t);
    return {
      position: GUILTY_CAMERA,
      target: v3Lerp(eye, [-0.2, 0.6, 0.6], 0.15),
      fov: 28,
    };
  }
  if (t < b.finish) {
    const tp = laggedTip(t);
    const lm = letterWorldAt(STORY.letters[STORY.dropped], t, STORY.keys, STORY.falls);
    const lPos: Vec3 = [lm[12], lm[13], lm[14]];
    const target = v3Lerp(lPos, tp, 0.4);
    return {
      position: [2.9, 0.75, 2.9],
      target: [target[0], target[1] + 0.1, target[2]],
      fov: 34,
    };
  }
  if (t < LAST_PLACED_T + 0.3) {
    const x = progress(t, b.finish, LAST_PLACED_T + 0.3);
    return orbitCam([0, 0.55, 0.35], 6.4, 28 - 18 * x, 24 - 4 * x, 32);
  }
  const x = smoothstep(LAST_PLACED_T + 0.3, b.end, t);
  return {
    position: v3Add(FINAL_CAMERA, [0, -0.05 * x, -0.5 * x]),
    target: [0, 0.92, 0.55],
    fov: 30,
  };
}

function focusOnDistance(cam: Camera3D, point: Vec3): number {
  const forward = v3Norm(v3Sub(cam.target, cam.position), [0, 0, -1]);
  return Math.max(0.05, v3Dot(v3Sub(point, cam.position), forward));
}

export function focusAt(t: number): { distance: number; blur: number } {
  const b = STORY.beats;
  const cam = cameraAt(t);
  if (t < b.work) return { distance: focusOnDistance(cam, laggedEye(t)), blur: 5 };
  if (t < R_START_T) return { distance: focusOnDistance(cam, laggedTip(t)), blur: 8 };
  if (t < SHOW_OFF_T) return { distance: focusOnDistance(cam, [-0.35, 0.33, WORD_Z]), blur: 12 };
  if (t < REACTION_T) return { distance: 5.6, blur: 5 };
  if (t < b.recover) return { distance: focusOnDistance(cam, laggedEye(t)), blur: 14 };
  if (t < b.finish) {
    const tp = laggedTip(t);
    const lm = letterWorldAt(STORY.letters[STORY.dropped], t, STORY.keys, STORY.falls);
    const target = v3Lerp([lm[12], lm[13], lm[14]], tp, 0.4);
    return { distance: focusOnDistance(cam, target), blur: 9 };
  }
  if (t < LAST_PLACED_T + 0.3) return { distance: 6.4, blur: 4 };
  const x = smoothstep(LAST_PLACED_T + 0.3, b.end, t);
  return { distance: FINAL_CAMERA[2] - WORD_Z - 0.5 * x, blur: 6 };
}

export function isDroppedLostAt(t: number): boolean {
  const letter = STORY.letters[STORY.dropped];
  const p = letterPhaseAt(letter, t);
  if (p.kind === "falling") return true;
  if (p.kind === "still") return !mat4Equal(p.m, letter.slot);
  return false;
}

const COS_17 = Math.cos(17 * DEG2RAD);
const COS_9 = Math.cos(9 * DEG2RAD);

const hexLinear = (hex: number): Vec3 => [
  srgbToLinear(((hex >> 16) & 255) / 255),
  srgbToLinear(((hex >> 8) & 255) / 255),
  srgbToLinear((hex & 255) / 255),
];
const DUST_COLOR = hexLinear(0xffd6a8);
const SPARK_COOL = hexLinear(0xff5a10);
const SPARK_HOT = hexLinear(0xfff2c0);

export type PointCloud = {
  positions: Vec3[];
  sizes: number[];
  colors: [number, number, number, number][];
};

export function dustPoints(t: number, q: Joints, beam: number): PointCloud | null {
  if (beam <= 0) return null;
  const eye = eyePos(q);
  const f = flange(q);
  const axis: Vec3 = [f[8], f[9], f[10]];
  const positions: Vec3[] = [];
  const sizes: number[] = [];
  const colors: [number, number, number, number][] = [];
  for (let i = 0; i < 4000; i++) {
    const r0 = hash(i * 4);
    const r1 = hash(i * 4 + 1);
    const r2 = hash(i * 4 + 2);
    const r3 = hash(i * 4 + 3);
    const px = -1.4 + 3.4 * r0 + noise1d(i, t * 0.25) * 0.08;
    const py = 0.05 + 2.4 * r1 + noise1d(i + 7919, t * 0.2) * 0.08 - 0.01 * t;
    const pz = -0.8 + 3.4 * r2 + noise1d(i + 15485, t * 0.25) * 0.08;
    const tx = px - eye[0], ty = py - eye[1], tz = pz - eye[2];
    const dist = Math.hypot(tx, ty, tz);
    const cone = smoothstep(COS_17, COS_9, (tx * axis[0] + ty * axis[1] + tz * axis[2]) / dist);
    const light = (beam * cone) / (1 + dist * dist);
    if (light > 0.01) {
      const radius = 0.006 + 0.004 * r3;
      const energy = 3 * light;
      positions.push([px, py, pz]);
      sizes.push(2 * radius);
      colors.push([
        linearToSrgb(DUST_COLOR[0] * energy),
        linearToSrgb(DUST_COLOR[1] * energy),
        linearToSrgb(DUST_COLOR[2] * energy),
        Math.min(1, light),
      ]);
    }
  }
  return positions.length > 0 ? { positions, sizes, colors } : null;
}

export function sparkPoints(t: number): PointCloud | null {
  const letter = STORY.letters[STORY.dropped];
  const trail = 1.5 / FPS;
  const DOTS = 8;
  const positions: Vec3[] = [];
  const sizes: number[] = [];
  const colors: [number, number, number, number][] = [];
  let impactIdx = 0;
  for (const fall of STORY.falls) {
    for (const [at, speed] of fall.impacts) {
      const idx = impactIdx++;
      if (speed <= 0.8) continue;
      const elapsed = t - at;
      if (elapsed < 0 || elapsed >= 1.0 + trail) continue;
      const lm = letterWorldAt(letter, at, STORY.keys, STORY.falls);
      const hitX = lm[12], hitZ = lm[14];
      const count = Math.floor(speed * 12);
      for (let i = 0; i < count; i++) {
        const id = (Math.imul(idx, 7919) + i) >>> 0;
        const dir = direction(id);
        const sp = speed * 0.9 * (0.35 + 0.65 * hash(id ^ 0x5bd1));
        const vx = dir[0] * sp;
        const vy = Math.abs(dir[1] * sp) * 0.8 + 0.3;
        const vz = dir[2] * sp;
        const life = 0.35 + 0.6 * hash(id ^ 0x2c1b);
        for (let k = 0; k < DOTS; k++) {
          const tail = k / DOTS;
          const age = elapsed - tail * trail;
          if (age < 0) continue;
          const x = age / life;
          if (x >= 1) continue;
          const px = hitX + vx * age;
          let py = 0.01 + vy * age - 4.9 * age * age;
          const pz = hitZ + vz * age;
          if (py < 0.005) py = 0.005 + (0.005 - py) * 0.25;
          const heat = 1 - x;
          const h2 = heat * heat;
          const fade = 1 - tail;
          const energy = (2 + 10 * heat) * fade;
          const r = SPARK_COOL[0] + (SPARK_HOT[0] - SPARK_COOL[0]) * h2;
          const g = SPARK_COOL[1] + (SPARK_HOT[1] - SPARK_COOL[1]) * h2;
          const b = SPARK_COOL[2] + (SPARK_HOT[2] - SPARK_COOL[2]) * h2;
          positions.push([px, py, pz]);
          sizes.push(2 * (0.003 + 0.004 * heat));
          colors.push([
            linearToSrgb(r * energy),
            linearToSrgb(g * energy),
            linearToSrgb(b * energy),
            heat * fade,
          ]);
        }
      }
    }
  }
  return positions.length > 0 ? { positions, sizes, colors } : null;
}
