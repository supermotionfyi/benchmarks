// Port of examples/arm from FFrames (github.com/dmtrKovalenko/fframes,
// commit a97d5803c4, MIT licence): a 37 second 3D short of a lab robot arm
// with a camera eye that spells "fframes", drops the "a" and picks it up again.
import * as THREE_NS from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const FPS = 60;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const DURATION_FRAMES = 2216;
export const DURATION = DURATION_FRAMES / FPS;
export const duration = DURATION;

export const ASSETS = [
  'Inter_18pt-ExtraBold.ttf',
  'IBMPlexMono-Regular.ttf',
  'IBMPlexMono-SemiBold.ttf',
  'floor-color.png',
  'floor-normal.png',
  'floor-ao-rough.png',
  'hazard.png',
  'grid.png',
  'screen.png',
  'blink.wav', 'boot.wav', 'clatter.wav', 'curious.wav', 'grip.wav', 'happy.wav',
  'lights.wav', 'music.wav', 'pat.wav', 'place.wav', 'proud.wav', 'room.wav',
  'scratch.wav', 'servos.wav', 'sigh.wav', 'tada.wav', 'uhoh.wav', 'whoosh.wav',
];

export const WORD = 'fframes';
export const WORD_Z = 1.25;
export const RACK_Z = -1.3;
export const INK = '#1c1d20';
export const ORANGE = '#ff4a00';
export const MASTER_GAIN_DB = 6.5;
export const LIMITER_CEILING_DB = -1.3;

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

// ---------------------------------------------------------------- math (same conventions as FFrames)

const BASE_H = 0.45;
const J2_UP = 0.42;
const A1 = 0.16;
const L2 = 1.05;
const A3 = 0.12;
const L3 = 1.0;
const J4_AT = 0.62;
const J6_OFFSET = 0.15;
const GRIP = 0.24;
const TIP = J6_OFFSET + GRIP;
const OPEN = 0.12;
const EYE = [0, 0.068, 0.1];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const progress = (t, s, e) => clamp((t - s) / (e - s), 0, 1);
const v2 = (x, y) => [x, y];
const v3 = (x, y, z) => [x, y, z];
const v3Add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const v3Sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const v3Scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const v3Lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const v3Dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const v3Cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const v3Len = (a) => Math.hypot(a[0], a[1], a[2]);
const v3Dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const v3Normalize = (a, fallback = [0, 1, 0]) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-8 ? [a[0] / l, a[1] / l, a[2] / l] : fallback;
};
const v2Normalize = (x, y) => {
  const l = Math.hypot(x, y);
  return l > 0 ? [x / l, y / l] : [0, 0];
};

const quatNorm = (q) => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]);
  return l > 1e-12 ? [q[0] / l, q[1] / l, q[2] / l, q[3] / l] : [0, 0, 0, 1];
};
const quatMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const quatInv = (q) => [-q[0], -q[1], -q[2], q[3]];
const quatRotate = (q, v) => {
  const tx = 2 * (q[1] * v[2] - q[2] * v[1]);
  const ty = 2 * (q[2] * v[0] - q[0] * v[2]);
  const tz = 2 * (q[0] * v[1] - q[1] * v[0]);
  return [
    v[0] + q[3] * tx + (q[1] * tz - q[2] * ty),
    v[1] + q[3] * ty + (q[2] * tx - q[0] * tz),
    v[2] + q[3] * tz + (q[0] * ty - q[1] * tx),
  ];
};
const quatFromAxisAngle = (axis, angle) => {
  const half = angle * 0.5;
  const s = Math.sin(half);
  const a = v3Normalize(axis, [0, 1, 0]);
  return [a[0] * s, a[1] * s, a[2] * s, Math.cos(half)];
};
const quatFromRotX = (a) => [Math.sin(a * 0.5), 0, 0, Math.cos(a * 0.5)];
const quatFromRotY = (a) => [0, Math.sin(a * 0.5), 0, Math.cos(a * 0.5)];
const quatFromRotZ = (a) => [0, 0, Math.sin(a * 0.5), Math.cos(a * 0.5)];
const quatFromScaledAxis = (v) => {
  const angle = Math.hypot(v[0], v[1], v[2]);
  if (angle < 1e-8) return [0, 0, 0, 1];
  return quatFromAxisAngle([v[0] / angle, v[1] / angle, v[2] / angle], angle);
};
const quatToScaledAxis = (q) => {
  const n = quatNorm(q);
  const s = n[3] < 0 ? -1 : 1;
  const w = n[3] * s;
  const x = n[0] * s, y = n[1] * s, z = n[2] * s;
  const sinHalf = Math.hypot(x, y, z);
  if (sinHalf < 1e-8) return [0, 0, 0];
  const angle = 2 * Math.atan2(sinHalf, w);
  return [(x / sinHalf) * angle, (y / sinHalf) * angle, (z / sinHalf) * angle];
};
const quatFromRotationArc = (from, to) => {
  const a = v3Normalize(from, [0, 1, 0]);
  const b = v3Normalize(to, [0, 1, 0]);
  const d = v3Dot(a, b);
  if (d > 0.999999) return [0, 0, 0, 1];
  if (d < -0.999999) {
    const ortho = Math.abs(a[0]) < 0.9 ? v3Cross([1, 0, 0], a) : v3Cross([0, 1, 0], a);
    return quatFromAxisAngle(ortho, Math.PI);
  }
  const c = v3Cross(a, b);
  return quatNorm([c[0], c[1], c[2], 1 + d]);
};
const quatFromMat3Cols = (c0, c1, c2) => {
  const m00 = c0[0], m10 = c0[1], m20 = c0[2];
  const m01 = c1[0], m11 = c1[1], m21 = c1[2];
  const m02 = c2[0], m12 = c2[1], m22 = c2[2];
  const trace = m00 + m11 + m22;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    return quatNorm([(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s]);
  }
  if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    return quatNorm([0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]);
  }
  if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    return quatNorm([(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]);
  }
  const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
  return quatNorm([(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s]);
};
const quatSlerp = (a, b, t) => {
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  let cosHalf = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (cosHalf < 0) {
    cosHalf = -cosHalf;
    bx = -bx; by = -by; bz = -bz; bw = -bw;
  }
  if (cosHalf > 0.9995) {
    return quatNorm([a[0] + (bx - a[0]) * t, a[1] + (by - a[1]) * t, a[2] + (bz - a[2]) * t, a[3] + (bw - a[3]) * t]);
  }
  const half = Math.acos(clamp(cosHalf, -1, 1));
  const sinHalf = Math.sin(half);
  const ra = Math.sin((1 - t) * half) / sinHalf;
  const rb = Math.sin(t * half) / sinHalf;
  return [a[0] * ra + bx * rb, a[1] * ra + by * rb, a[2] * ra + bz * rb, a[3] * ra + bw * rb];
};

const mat4Identity = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mat4FromTranslation = (p) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1];
const mat4FromQuatTranslation = (q, p) => {
  const [x, y, z, w] = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    1 - (yy + zz), xy + wz, xz - wy, 0,
    xy - wz, 1 - (xx + zz), yz + wx, 0,
    xz + wy, yz - wx, 1 - (xx + yy), 0,
    p[0], p[1], p[2], 1,
  ];
};
const mat4Mul = (a, b) => {
  const out = new Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
};
const mat4InvRigid = (m) => {
  const tx = m[12], ty = m[13], tz = m[14];
  return [
    m[0], m[4], m[8], 0,
    m[1], m[5], m[9], 0,
    m[2], m[6], m[10], 0,
    -(m[0] * tx + m[1] * ty + m[2] * tz),
    -(m[4] * tx + m[5] * ty + m[6] * tz),
    -(m[8] * tx + m[9] * ty + m[10] * tz),
    1,
  ];
};
const mat4TransformPoint = (m, p) => [
  m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
  m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
  m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
];
const mat4Decompose = (m) => ({
  pos: [m[12], m[13], m[14]],
  rot: quatFromMat3Cols([m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]),
});
const jointsLerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const jointsAdd = (a, b) => a.map((v, i) => v + b[i]);
const chain = (q) => [
  mat4FromQuatTranslation(quatFromRotY(q[0]), [0, BASE_H, 0]),
  mat4FromQuatTranslation(quatFromRotX(q[1]), [0, J2_UP, A1]),
  mat4FromQuatTranslation(quatFromRotX(q[2]), [0, L2, 0]),
  mat4FromQuatTranslation(quatFromRotZ(q[3]), [0, A3, J4_AT]),
  mat4FromQuatTranslation(quatFromRotX(q[4]), [0, 0, L3 - J4_AT]),
  mat4FromQuatTranslation(quatFromRotZ(q[5]), [0, 0, J6_OFFSET]),
];
const jointWorlds = (q) => {
  const locals = chain(q);
  const out = [];
  let acc = mat4Identity();
  for (const local of locals) {
    acc = mat4Mul(acc, local);
    out.push(acc);
  }
  return out;
};
const flange = (q) => jointWorlds(q)[5];
const tip = (q) => mat4Mul(flange(q), mat4FromTranslation([0, 0, GRIP]));
const eyePos = (q) => mat4TransformPoint(flange(q), EYE);

const unwrapAngle = (a, near) => a + Math.round((near - a) / TAU) * TAU;
function solveIK(position, rotation, hint) {
  const axis = quatRotate(rotation, [0, 0, 1]);
  const wrist = v3Sub(position, v3Scale(axis, TIP));
  const q1 = unwrapAngle(Math.atan2(wrist[0], wrist[2]), hint[0]);
  const r = Math.hypot(wrist[0], wrist[2]) - A1;
  const h = wrist[1] - (BASE_H + J2_UP);
  const l3 = Math.hypot(L3, A3);
  const phi = Math.atan2(A3, L3);
  const d = clamp(Math.hypot(r, h), 0.05, L2 + l3 - 1e-3);
  const gamma = Math.atan2(h, r);
  const psi = Math.acos(clamp((L2 * L2 + d * d - l3 * l3) / (2 * L2 * d), -1, 1));
  const theta2 = gamma + psi;
  const elbowX = L2 * Math.cos(theta2);
  const elbowY = L2 * Math.sin(theta2);
  const theta3 = Math.atan2(h - elbowY, r - elbowX) - phi;
  const q2 = Math.PI / 2 - theta2;
  const q3 = -theta3 - q2;
  const r3 = quatMul(quatFromRotY(q1), quatFromRotX(q2 + q3));
  const m = quatMul(quatInv(r3), rotation);
  const z = quatRotate(m, [0, 0, 1]);
  const b = Math.acos(clamp(z[2], -1, 1));
  const candidates = Math.abs(Math.sin(b)) < 1e-4
    ? [[hint[3], z[2] > 0 ? 0 : Math.PI]]
    : [[Math.atan2(z[0], -z[1]), b], [Math.atan2(z[0], -z[1]) + Math.PI, -b]];
  let bestCost = Infinity;
  let best = [q1, q2, q3, 0, 0, 0];
  for (const [rawA, bCand] of candidates) {
    const a = unwrapAngle(rawA, hint[3]);
    const n = quatMul(quatInv(quatMul(quatFromRotZ(a), quatFromRotX(bCand))), m);
    const x = quatRotate(n, [1, 0, 0]);
    const c = unwrapAngle(Math.atan2(x[1], x[0]), hint[5]);
    const cost = Math.abs(a - hint[3]) + 0.5 * Math.abs(c - hint[5]) + 0.3 * Math.abs(bCand - hint[4]);
    if (cost < bestCost) {
      bestCost = cost;
      best = [q1, q2, q3, a, bCand, c];
    }
  }
  return best;
}
function frameQuat(x, z) {
  const zn = v3Normalize(z, [0, 0, 1]);
  const yn = v3Normalize(v3Cross(zn, x), [0, 1, 0]);
  const xn = v3Cross(yn, zn);
  return quatFromMat3Cols(xn, yn, zn);
}
const toolDown = (fingers) => frameQuat(fingers, [0, -1, 0]);
function looking(look, roll) {
  const z = v3Normalize(look, [0, 0, 1]);
  const side = v3Normalize(v3Cross([0, 1, 0], z), [1, 0, 0]);
  return quatMul(quatFromAxisAngle(z, roll), frameQuat(side, z));
}

// ---------------------------------------------------------------- random / noise / effects
function hash(n) {
  let x = (Math.imul(n >>> 0, 0x9e3779b9) ^ 0x85ebca6b) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x = (x ^ (x >>> 15)) >>> 0;
  x = Math.imul(x, 0x846ca68b) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return (x >>> 8) / 16777216;
}
function noise1d(seed, x) {
  const i = Math.floor(x);
  const f = x - i;
  const cell = (((i | 0) + Math.imul(seed >>> 0, 1013)) >>> 0);
  const g0 = hash(cell) * 2 - 1;
  const g1 = hash((cell + 1) >>> 0) * 2 - 1;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  const a = g0 * f;
  const b = g1 * (f - 1);
  return 2 * (a + (b - a) * u);
}
function direction(seed) {
  const u = hash((Math.imul(seed >>> 0, 2) + 1) >>> 0) * 2 - 1;
  const phi = hash((Math.imul(seed >>> 0, 2) + 2) >>> 0) * TAU;
  const r = Math.sqrt(Math.max(0, 1 - u * u));
  return [r * Math.cos(phi), u, r * Math.sin(phi)];
}
function convexHull(circles) {
  const points = [];
  for (const [[cx, cy], r] of circles) {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU;
      points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  points.sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of points) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}
function regularPolygon(radius, sides) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = Math.PI / 2 + (i / sides) * TAU;
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return pts;
}

// ---------------------------------------------------------------- story data (exact FFrames numbers)
const TRACKING = 0.035;
const DEPTH = 0.1;

// Metrics of the glyphs of "fframes" in Inter 18pt ExtraBold at size 0.68 (from the font outlines).
const GLYPH_METRICS = [
  { ch: 'f', originX: 0, advance: 0.27658, minX: 0.00664, maxX: 0.26961, minY: 0, maxY: 0.51266, topX: 0.20416, topY: 0.47766, stem: { cx: 0.12684, cy: 0.16405, half: 0.05744 } },
  { ch: 'f', originX: 0.27658, advance: 0.27658, minX: 0.00664, maxX: 0.26961, minY: 0, maxY: 0.51266, topX: 0.20416, topY: 0.47766, stem: { cx: 0.12684, cy: 0.16405, half: 0.05744 } },
  { ch: 'r', originX: 0.55316, advance: 0.28156, minX: 0.03686, maxX: 0.27127, minY: 0, maxY: 0.37055, topX: 0.22609, topY: 0.33555, stem: { cx: 0.09463, cy: 0.11858, half: 0.05777 } },
  { ch: 'a', originX: 0.83473, advance: 0.39678, minX: 0.01959, maxX: 0.35992, minY: -0.00664, maxY: 0.37188, topX: 0.20598, topY: 0.33688, stem: { cx: 0.30174, cy: 0.11448, half: 0.05819 } },
  { ch: 'm', originX: 1.2315, advance: 0.62654, minX: 0.03686, maxX: 0.58969, minY: 0, maxY: 0.37221, topX: 0.34631, topY: 0.33721, stem: { cx: 0.53208, cy: 0.11911, half: 0.05761 } },
  { ch: 'e', originX: 1.85805, advance: 0.40408, minX: 0.02258, maxX: 0.38316, minY: -0.0073, maxY: 0.37188, topX: 0.2152, topY: 0.33688, stem: { cx: 0.27715, cy: 0.11403, half: 0.00212 } },
  { ch: 's', originX: 2.26213, advance: 0.38482, minX: 0.02025, maxX: 0.3649, minY: -0.0073, maxY: 0.37188, topX: 0.19576, topY: 0.33688, stem: { cx: 0.305, cy: 0.11403, half: 0.05976 } },
];

const SOUND_FILES = {
  LightsOn: ['lights.wav', -4.0],
  Boot: ['boot.wav', -16.0],
  Blink: ['blink.wav', -16.0],
  Curious: ['curious.wav', -15.0],
  Happy: ['happy.wav', -16.0],
  Grip: ['grip.wav', -10.0],
  Place: ['place.wav', -5.0],
  Whoosh: ['whoosh.wav', -16.0],
  Scratch: ['scratch.wav', -4.0],
  UhOh: ['uhoh.wav', -13.0],
  Sigh: ['sigh.wav', -14.0],
  Pat: ['pat.wav', -9.0],
  Proud: ['proud.wav', -15.0],
  TaDa: ['tada.wav', -14.0],
};
function effectSound(sound) {
  if (sound.kind === 'Clatter') {
    return ['clatter.wav', -14.0 + 4.0 * Math.min(sound.speed, 4.0)];
  }
  return SOUND_FILES[sound.kind];
}

const EASE = {
  Smooth: { apply: (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); } },
  Out: { apply: (x) => { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); } },
  In: { apply: (x) => { x = clamp(x, 0, 1); return x * x * x; } },
  outBack: (s) => ({ apply: (x) => { x = clamp(x, 0, 1); return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); } }),
  inBack: (s) => ({ apply: (x) => { x = clamp(x, 0, 1); return (s + 1) * x * x * x - s * x * x; } }),
};

function sampleTrack(keys, t) {
  let lo = 0, hi = keys.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].t <= t) lo = mid + 1;
    else hi = mid;
  }
  let q, gap, alive;
  if (lo === 0) {
    q = keys[0].q; gap = keys[0].gap; alive = keys[0].alive;
  } else if (lo >= keys.length) {
    const l = keys[keys.length - 1];
    q = l.q; gap = l.gap; alive = l.alive;
  } else {
    const a = keys[lo - 1], b = keys[lo];
    const s = (t - a.t) / Math.max(b.t - a.t, 1e-6);
    const x = b.ease.apply(s);
    const linear = clamp(s, 0, 1);
    q = jointsLerp(a.q, b.q, x);
    gap = a.gap + (b.gap - a.gap) * x;
    alive = a.alive + (b.alive - a.alive) * linear;
  }
  const idle = [
    0.035 * Math.sin(t * 1.3) * alive,
    0.03 * Math.sin(t * 1.7 + 1.0) * alive,
    0.04 * Math.sin(t * 2.1 + 2.0) * alive,
    0.05 * Math.sin(t * 0.9 + 3.0) * alive,
    0.07 * Math.sin(t * 1.1 + 0.5) * alive,
    0.04 * Math.sin(t * 0.7 + 1.5) * alive,
  ];
  return { q: jointsAdd(q, idle), gap };
}

const FALL_RATE = 480;
const fallAt = (fall, t) => {
  const x = Math.max(0, (t - fall.start) * FALL_RATE);
  const i = Math.min(Math.floor(x), fall.frames.length - 1);
  const j = Math.min(i + 1, fall.frames.length - 1);
  const f = clamp(x - i, 0, 1);
  const a = mat4Decompose(fall.frames[i]);
  const b = mat4Decompose(fall.frames[j]);
  return mat4FromQuatTranslation(quatSlerp(a.rot, b.rot, f), v3Lerp(a.pos, b.pos, f));
};
const fallEnd = (fall) => fall.start + fall.frames.length / FALL_RATE;

function simulateFall(start, m0, v0, w0, bounds) {
  const corners = [];
  for (const x of [bounds.min[0], bounds.max[0]])
    for (const y of [bounds.min[1], bounds.max[1]])
      for (const z of [bounds.min[2], bounds.max[2]]) corners.push([x, y, z]);
  const d0 = mat4Decompose(m0);
  let rot = d0.rot;
  let pos = d0.pos.slice();
  let v = v0.slice();
  let w = w0.slice();
  const dt = 1 / FALL_RATE;
  const frames = [];
  const impacts = [];
  let t = 0;
  let settling = null;
  while (true) {
    frames.push(mat4FromQuatTranslation(rot, pos));
    if (settling !== null) {
      const x = Math.min((t - settling.since) / 0.45, 1);
      const up = quatRotate(rot, [0, 1, 0]);
      const heading = v3Normalize([up[0], 0, up[2]], [0, 0, -1]);
      const targetRot = quatFromMat3Cols(v3Normalize(v3Cross(heading, [0, 1, 0]), [1, 0, 0]), heading, [0, 1, 0]);
      const e = 1 - Math.pow(1 - x, 3);
      rot = quatSlerp(settling.fromRot, targetRot, e);
      const slide = v3Add(settling.fromPos, v3Scale(v, 0.12 * e));
      let lowest = Infinity;
      for (const c of corners) {
        const cy = quatRotate(rot, c)[1];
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
        const cy = quatRotate(rot, c)[1] + pos[1];
        if (cy < lowest) lowest = cy;
      }
      if (lowest < 0 && v[1] < 0) {
        pos = [pos[0], pos[1] - lowest, pos[2]];
        impacts.push([start + t, -v[1]]);
        v = [v[0] * 0.55, -v[1] * 0.32, v[2] * 0.55];
        w = v3Add(v3Scale(w, 0.45), [v[2] * 3, 0, -v[0] * 3]);
        if (impacts.length >= 2 || v[1] < 0.7) settling = { since: t, fromRot: rot, fromPos: pos };
      }
    }
    t += dt;
    if (t > 4) break;
  }
  return { start, frames, impacts };
}

class Director {
  constructor(initial) {
    this.keys = [initial];
    this.t = initial.t;
  }
  last() { return this.keys[this.keys.length - 1]; }
  key(dt, q, gap, ease, alive) {
    this.t += dt;
    this.keys.push({ t: this.t, q, gap, ease, alive });
  }
  pose(dt, tipPos, rotation, gap, ease, alive) {
    const q = solveIK(tipPos, rotation, this.last().q);
    this.key(dt, q, gap, ease, alive);
    return q;
  }
  look(dt, at, target, roll, ease, alive) {
    return this.pose(dt, at, looking(v3Sub(target, at), roll), this.last().gap, ease, alive);
  }
  hold(dt, alive) {
    const k = this.last();
    this.key(dt, k.q, k.gap, EASE.Smooth, alive);
  }
  gap(dt, gapVal) {
    const k = this.last();
    this.key(dt, k.q, gapVal, EASE.Out, 0);
  }
  joints(dt, offsets, ease, alive) {
    const k = this.last();
    this.key(dt, jointsAdd(k.q, offsets), k.gap, ease, alive);
  }
}

const GUILTY_CAMERA = [0.55, 1.32, 3.25];
const FINAL_CAMERA = [0.0, 1.25, 7.2];
const HELLO_CAMERA = [3.2, 1.25, 4.9];

function buildStory() {
  const count = GLYPH_METRICS.length;
  const lastG = GLYPH_METRICS[count - 1];
  const wordWidth = lastG.originX + lastG.advance + TRACKING * (count - 1);
  const rackOrder = [4, 1, 6, 0, 3, 5, 2];
  const letters = GLYPH_METRICS.map((g, i) => {
    const bounds = {
      min: [g.minX, g.minY, -DEPTH * 0.5],
      max: [g.maxX, g.maxY, DEPTH * 0.5],
    };
    const center = [(g.minX + g.maxX) * 0.5, (g.minY + g.maxY) * 0.5, 0];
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
      phases: [[0, { kind: 'still', m: rack }]],
    };
  });

  const sounds = [];
  const log = [];
  const blinks = [];
  const falls = [];
  const beats = { lights: 0, wake: 0, work: 0, drop: 0, recover: 0, finish: 0, tada: 0, end: 0 };
  const pushSound = (t, kind, speed) => sounds.push({ t, sound: kind === 'Clatter' ? { kind, speed } : { kind } });
  const say = (t, text, alert) => log.push({ t, text, alert });
  const effect = (kind) => ({ kind });

  const asleepTip = [0.05, 0.24, 0.95];
  const asleep = solveIK(asleepTip, looking([0.05, -1, 0.45], 0.25), [0, 0.4, 1, 0, 0.8, 0]);
  const d = new Director({ t: 0, q: asleep, gap: 0.03, ease: EASE.Smooth, alive: 0.15 });
  beats.wake = 0.8;
  pushSound(0.75, 'Boot');
  say(0.8, 'BOOT  OD-ARM 7.2 ...... OK', false);
  d.hold(2.0, 0.15);

  d.look(0.9, [0.1, 0.62, 0.95], [0.2, 0, 2.2], 0.15, EASE.inBack(0.4), 0.3);
  d.joints(0.35, [0, 0.08, 0.1, 0, 0.25, 0], EASE.Smooth, 0.2);
  blinks.push(d.t + 0.1);
  pushSound(d.t + 0.1, 'Blink');
  d.look(0.75, [0, 2.15, 0.55], [0, 3.5, 1.4], 0, EASE.outBack(1.6), 0);
  beats.lights = d.t - 0.2;
  pushSound(beats.lights, 'LightsOn');
  d.gap(0.2, OPEN);
  d.look(0.55, [0.25, 1.35, 1.05], HELLO_CAMERA, 0.35, EASE.outBack(1.2), 0.5);
  pushSound(d.t - 0.2, 'Curious');
  say(d.t - 0.2, 'VISION ONLINE  FACE DETECTED', false);
  d.look(0.25, [0.25, 1.35, 1.05], HELLO_CAMERA, -0.25, EASE.Smooth, 0.4);
  blinks.push(d.t);
  pushSound(d.t, 'Blink');
  d.hold(0.3, 0.6);
  const rackCenter = [0, 0.3, RACK_Z];
  d.look(0.45, [-0.2, 1.4, -0.35], rackCenter, 0, EASE.Smooth, 0.3);
  d.look(0.2, [0.2, 1.4, 0.7], HELLO_CAMERA, 0.2, EASE.Out, 0.2);
  d.look(0.3, [-0.15, 1.45, -0.4], rackCenter, -0.1, EASE.outBack(1.3), 0.3);
  pushSound(d.t, 'Happy');
  say(d.t, 'TASK  SPELL "fframes"', false);
  d.hold(0.25, 0.5);
  beats.work = d.t;

  const carry = 0.68;
  const rot = toolDown([0, 0, 1]);
  const pickPlace = (i, pace, flourish) => {
    const l = letters[i];
    const grab = mat4TransformPoint(l.rack, l.top);
    const place = mat4TransformPoint(l.slot, l.top);
    d.pose(0.62 * pace, [grab[0], grab[1] + carry, grab[2]], rot, OPEN, EASE.Smooth, 0);
    d.pose(0.24 * pace, grab, rot, OPEN, EASE.Smooth, 0);
    d.gap(0.12 * pace, 0.057);
    const tGrab = d.t - 0.04 * pace;
    pushSound(tGrab - 0.05, 'Grip');
    const tipMat = tip(sampleTrack(d.keys, tGrab).q);
    const rel = mat4Mul(mat4InvRigid(tipMat), l.rack);
    l.phases.push([tGrab, { kind: 'carried', rel }]);
    d.pose(0.24 * pace, [grab[0], grab[1] + carry, grab[2]], rot, 0.057, EASE.outBack(0.6), 0);
    pushSound(d.t, 'Whoosh');
    d.pose(0.62 * pace, [place[0], place[1] + carry, place[2]], rot, 0.057, flourish ? EASE.outBack(1.0) : EASE.Smooth, 0);
    d.pose(0.24 * pace, place, rot, 0.057, EASE.In, 0);
    const tPlace = d.t;
    l.phases.push([tPlace, { kind: 'still', m: l.slot }]);
    pushSound(tPlace, 'Place');
    d.gap(0.1 * pace, OPEN);
    d.pose(0.22 * pace, [place[0], place[1] + 0.35, place[2]], rot, OPEN, EASE.Out, 0.2);
    return tPlace;
  };
  say(pickPlace(0, 1.05, false), 'PLACE  f ............. OK', false);
  say(pickPlace(1, 0.8, false), 'PLACE  f ............. OK', false);
  say(pickPlace(2, 0.68, true), 'PLACE  r ............. OK', false);
  d.joints(0.12, [0, 0, 0, 0, 0, 0.5], EASE.Out, 0);
  d.joints(0.12, [0, 0, 0, 0, 0, -1.0], EASE.Smooth, 0);
  d.joints(0.14, [0, 0, 0, 0, 0, 0.5], EASE.outBack(1.0), 0);
  pushSound(d.t, 'Happy');

  const aIdx = 3;
  const la = letters[aIdx];
  const grabA = mat4TransformPoint(la.rack, la.top);
  d.pose(0.5, [grabA[0], grabA[1] + carry, grabA[2]], rot, OPEN, EASE.Smooth, 0);
  d.pose(0.2, grabA, rot, OPEN, EASE.Smooth, 0);
  d.gap(0.1, 0.057);
  const tGrabA = d.t - 0.03;
  pushSound(tGrabA - 0.05, 'Grip');
  const relA = mat4Mul(mat4InvRigid(tip(sampleTrack(d.keys, tGrabA).q)), la.rack);
  la.phases.push([tGrabA, { kind: 'carried', rel: relA }]);
  say(d.t, 'PLACE  a  WITH STYLE', false);
  d.pose(0.3, [grabA[0], grabA[1] + 1.05, grabA[2] + 0.25], rot, 0.057, EASE.outBack(0.8), 0);
  d.joints(0.25, [0.12, -0.1, -0.1, 0, 0, -0.6], EASE.Smooth, 0);
  const swingFrom = d.t;
  const targetAbove = v3Add(mat4TransformPoint(la.slot, la.top), [0, carry, 0]);
  const qSwing = solveIK(v3Add(targetAbove, [0.25, 0.25, 0]), rot, d.last().q);
  qSwing[5] += TAU * 1.5;
  d.key(0.95, qSwing, 0.057, EASE.inBack(0.25), 0);
  pushSound(swingFrom + 0.15, 'Whoosh');
  const tDrop = swingFrom + 0.62;
  beats.drop = tDrop;
  const dt = 1 / 240;
  const atMat = (t) => mat4Mul(tip(sampleTrack(d.keys, t).q), relA);
  const m0 = atMat(tDrop);
  const ma = atMat(tDrop - dt);
  const mb = atMat(tDrop + dt);
  const vRaw = v3Scale(v3Sub([mb[12], mb[13], mb[14]], [ma[12], ma[13], ma[14]]), 1 / (2 * dt));
  const ra = mat4Decompose(ma).rot;
  const rb = mat4Decompose(mb).rot;
  const w0 = v3Scale(quatToScaledAxis(quatMul(rb, quatInv(ra))), 1 / (2 * dt));
  const landing = [1.3, 0, 0.4];
  const p0 = [m0[12], m0[13], m0[14]];
  const vy = clamp(vRaw[1], -0.5, 1.5);
  const flight = (vy + Math.sqrt(vy * vy + 2 * 9.81 * p0[1])) / 9.81;
  const reach = v3Scale(v3Sub(landing, p0), 0.85 / flight);
  const v0 = [reach[0], vy, reach[2]];
  const fall = simulateFall(tDrop, m0, v0, v3Scale(w0, 0.6), la.bounds);
  const lying = fall.frames[fall.frames.length - 1];
  for (const [impT, speed] of fall.impacts) pushSound(impT, 'Clatter', speed);
  const fEnd = fallEnd(fall);
  falls.push(fall);
  la.phases.push([tDrop, { kind: 'falling', idx: 0 }]);
  la.phases.push([fEnd, { kind: 'still', m: lying }]);
  pushSound(tDrop, 'Scratch');
  say(tDrop + 0.05, 'ERR 0x7A  GRIP LOST', true);
  pushSound(tDrop - 0.05, 'Grip');

  d.gap(0.15, OPEN);
  d.hold(0.55, 0);
  const letterAt = mat4TransformPoint(lying, [(la.bounds.min[0] + la.bounds.max[0]) * 0.5, (la.bounds.min[1] + la.bounds.max[1]) * 0.5, 0]);
  const headTip = tip(d.last().q);
  const headPos = [headTip[12], headTip[13], headTip[14]];
  d.look(0.8, [headPos[0], headPos[1] - 0.1, headPos[2]], letterAt, 0.2, EASE.Smooth, 0.1);
  pushSound(d.t - 0.1, 'UhOh');
  say(d.t, 'STATUS  NOBODY SAW THAT', false);
  d.hold(0.5, 0.2);
  const guilty = [0.3, 1.3, 1.25];
  d.look(0.7, guilty, GUILTY_CAMERA, -0.25, EASE.Smooth, 0);
  blinks.push(d.t + 0.5);
  pushSound(d.t + 0.5, 'Blink');
  d.hold(1.0, 0.3);
  d.look(0.16, guilty, letterAt, 0.1, EASE.Out, 0);
  d.hold(0.18, 0);
  d.look(0.16, guilty, GUILTY_CAMERA, -0.2, EASE.Out, 0);
  d.hold(0.35, 0.2);
  blinks.push(d.t - 0.1);
  say(d.t, 'SOMEBODY SAW THAT', true);
  d.joints(0.75, [0, 0.18, 0.28, 0, 0.45, 0], EASE.Smooth, 0);
  pushSound(d.t - 0.6, 'Sigh');
  d.hold(0.35, 0.2);
  beats.recover = d.t;

  say(d.t, 'RETRY  a  (CAREFULLY)', false);
  const stemWorld = mat4TransformPoint(lying, la.stemCenter);
  const lyingRot = mat4Decompose(lying).rot;
  const grabRot = quatMul(lyingRot, frameQuat([1, 0, 0], [0, 0, -1]));
  d.look(0.75, [stemWorld[0], stemWorld[1] + 0.55, stemWorld[2] + 0.25], stemWorld, 0.3, EASE.Smooth, 0.1);
  d.hold(0.3, 0.2);
  d.pose(0.6, [stemWorld[0], stemWorld[1] + 0.3, stemWorld[2]], grabRot, OPEN, EASE.Smooth, 0);
  d.pose(0.45, stemWorld, grabRot, OPEN, EASE.Smooth, 0);
  const stemGap = la.stemHalf + 0.007;
  d.gap(0.2, stemGap);
  const tRegrab = d.t - 0.05;
  pushSound(tRegrab - 0.05, 'Grip');
  const rel2 = mat4Mul(mat4InvRigid(tip(sampleTrack(d.keys, tRegrab).q)), lying);
  la.phases.push([tRegrab, { kind: 'carried', rel: rel2 }]);
  d.pose(0.55, [stemWorld[0], stemWorld[1] + 0.4, stemWorld[2]], grabRot, stemGap, EASE.Smooth, 0);
  const slotTip = mat4Mul(la.slot, mat4InvRigid(rel2));
  const { pos: slotPos, rot: slotRot } = mat4Decompose(slotTip);
  d.pose(1.0, [slotPos[0], slotPos[1] + 0.35, slotPos[2]], slotRot, stemGap, EASE.Smooth, 0);
  d.pose(0.5, slotPos, slotRot, stemGap, EASE.Smooth, 0);
  const tPlaceA = d.t;
  la.phases.push([tPlaceA, { kind: 'still', m: la.slot }]);
  pushSound(tPlaceA, 'Place');
  say(tPlaceA, 'PLACE  a ............. OK', false);
  d.gap(0.12, OPEN);
  const back = quatRotate(slotRot, [0, 0, -1]);
  d.pose(0.35, v3Add(slotPos, [back[0] * 0.2, back[1] * 0.2 + 0.05, back[2] * 0.2]), slotRot, OPEN, EASE.Out, 0);
  const topA = mat4TransformPoint(la.slot, la.top);
  d.pose(0.45, [topA[0], topA[1] + 0.16, topA[2]], rot, 0.03, EASE.Smooth, 0);
  for (let k = 0; k < 2; k++) {
    d.pose(0.1, [topA[0], topA[1] + 0.05, topA[2]], rot, 0.03, EASE.In, 0);
    pushSound(d.t, 'Pat');
    d.pose(0.14, [topA[0], topA[1] + 0.16, topA[2]], rot, 0.03, EASE.Out, 0);
  }
  d.joints(0.25, [0, -0.05, -0.05, 0, -0.3, 0], EASE.outBack(1.5), 0.3);
  pushSound(d.t - 0.1, 'Happy');
  beats.finish = d.t;

  const restSpecs = [
    [4, 0.62, 'PLACE  m ............. OK'],
    [5, 0.58, 'PLACE  e ............. OK'],
    [6, 0.56, 'PLACE  s ............. OK'],
  ];
  for (const [idx, pace, msg] of restSpecs) say(pickPlace(idx, pace, false), msg, false);
  say(d.t + 0.1, 'TASK COMPLETE  1 INCIDENT', false);
  const wordCenter = [0, 0.25, WORD_Z];
  d.look(0.7, [0, 1.55, 0.55], wordCenter, 0, EASE.Smooth, 0.3);
  d.hold(0.5, 0.5);
  d.look(0.5, [0, 1.5, 0.75], FINAL_CAMERA, 0.25, EASE.outBack(1.2), 0.3);
  pushSound(d.t - 0.1, 'Proud');
  d.hold(0.35, 0.4);
  d.joints(0.45, [0, 0.22, 0.3, 0, 0.65, 0], EASE.Smooth, 0);
  d.hold(0.25, 0);
  d.joints(0.4, [0, -0.24, -0.32, 0, -0.7, 0], EASE.outBack(1.3), 0.2);
  beats.tada = d.t;
  pushSound(d.t, 'TaDa');
  say(d.t, 'HUMILITY  NOT FOUND', false);
  for (let k = 0; k < 2; k++) {
    d.gap(0.09, 0.02);
    d.gap(0.09, OPEN);
  }
  blinks.push(d.t + 0.2);
  d.hold(1.7, 0.6);
  beats.end = d.t;

  sounds.sort((a, b) => a.t - b.t);
  const durationSec = beats.end + 0.6;
  return { keys: d.keys, letters, falls, sounds, log, blinks, beats, dropped: aIdx, duration: durationSec };
}

export const STORY = buildStory();
export const beats = STORY.beats;
export const log = STORY.log;
export const durationSeconds = STORY.duration;
const toDbGain = (db) => Math.pow(10, db / 20);

// The audio map: three beds plus the events, with the film's master gain folded in.
export const sounds = (() => {
  const master = toDbGain(MASTER_GAIN_DB);
  const list = [
    { t: 0, name: 'music.wav', source: 'bed', gainDb: -4.0, fadeIn: 0 },
    { t: 0, name: 'room.wav', source: 'bed', gainDb: -18.0, fadeIn: 0.5 },
    { t: 0, name: 'servos.wav', source: 'bed', gainDb: -11.0, fadeIn: 0 },
  ];
  for (const event of STORY.sounds) {
    const [name, db] = effectSound(event.sound);
    list.push({ t: Math.max(0, event.t), name, source: 'event', gainDb: db, fadeIn: 0 });
  }
  return list.map((s) => ({
    ...s,
    trackGainDb: s.gainDb,
    gainDb: s.gainDb + MASTER_GAIN_DB,
    gain: toDbGain(s.gainDb) * master,
  }));
})();

const PHASE_SPAN = 0.07;
const beamCos17 = Math.cos(17 * DEG);
const beamCos9 = Math.cos(9 * DEG);

function letterPhaseAt(letter, t) {
  let lo = 0, hi = letter.phases.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (letter.phases[mid][0] <= t) lo = mid + 1;
    else hi = mid;
  }
  return letter.phases[Math.max(0, lo - 1)][1];
}
function mat4Equal(a, b) {
  for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-5) return false;
  return true;
}
function letterWorldAt(letter, t) {
  const p = letterPhaseAt(letter, t);
  if (p.kind === 'still') return p.m;
  if (p.kind === 'carried') return mat4Mul(tip(sampleTrack(STORY.keys, t).q), p.rel);
  return fallAt(STORY.falls[p.idx], t);
}
function placedTime(i) {
  const letter = STORY.letters[i];
  for (let k = letter.phases.length - 1; k >= 0; k--) {
    const [pt, p] = letter.phases[k];
    if (p.kind === 'still' && mat4Equal(p.m, letter.slot)) return pt;
  }
  return 0;
}
const SHOW_OFF_T = placedTime(2) + 0.45;
const REACTION_T = STORY.beats.drop + 1.25;
const R_START_T = placedTime(2) - 1.2;
const LAST_PLACED_T = placedTime(6);

export function placedCount(t) {
  let n = 0;
  for (const l of STORY.letters) {
    const p = letterPhaseAt(l, t);
    if (p.kind === 'still' && mat4Equal(p.m, l.slot)) n++;
  }
  return n;
}
export function lightsLevel(t) {
  const on = STORY.beats.lights;
  if (t < on) return 0;
  const x = t - on;
  if (x < 0.35) {
    const flick = [0, 0.06, 0.12, 0.2, 0.27];
    let count = 0;
    for (const f of flick) if (x >= f) count++;
    return count % 2 === 1 ? 0.75 : 0.08;
  }
  return smoothstep(0.35, 0.6, x) * 0.25 + 0.75;
}
function lidAt(t) {
  const awake = smoothstep(STORY.beats.wake + 0.6, STORY.beats.wake + 1.0, t);
  let blink = 0;
  for (const b of STORY.blinks) {
    const v = 1 - smoothstep(0, 0.07, Math.abs(t - b));
    if (v > blink) blink = v;
  }
  return awake * (1 - blink);
}
function carryingAt(t) {
  for (const l of STORY.letters) if (letterPhaseAt(l, t).kind === 'carried') return true;
  return false;
}
function expressionAt(t) {
  const wake = STORY.beats.wake;
  const booting = smoothstep(wake, wake + 0.5, t);
  const inFlicker = t >= wake + 0.5 && t < wake + 0.8;
  const flicker = inFlicker && hash(Math.floor((t - wake) * 40) + 5) > 0.5 ? 0.3 : 1;
  const beam = clamp(1 - lightsLevel(t), 0, 1);
  return {
    ring: 0.8 + booting * (2.2 + 0.8 * Math.max(0, Math.sin(t * 2))) + 3 * smoothstep(STORY.beats.tada, STORY.beats.tada + 0.3, t),
    status: carryingAt(t) ? 7 : 0.5 * booting,
    eye: 7 * smoothstep(wake + 0.5, wake + 0.8, t) * flicker,
    lid: lidAt(t),
    beam,
  };
}
function lagged(t, fn) {
  let s = [0, 0, 0];
  for (let k = 0; k < 5; k++) {
    const p = fn(sampleTrack(STORY.keys, Math.max(0, t - k * 0.05)).q);
    s = v3Add(s, p);
  }
  return v3Scale(s, 0.2);
}
const laggedTip = (t) => lagged(t, (q) => { const m = tip(q); return [m[12], m[13], m[14]]; });
const laggedEye = (t) => lagged(t, eyePos);

function orbitCam(target, distance, azimuthDeg, elevationDeg, fov) {
  const az = azimuthDeg * DEG, el = elevationDeg * DEG;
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
function shakeCamera(cam, t) {
  let amount = 0;
  for (const fall of STORY.falls) {
    for (const [at, speed] of fall.impacts) {
      if (t >= at) amount += 0.35 * speed * Math.exp(-(t - at) * 10);
    }
  }
  if (amount < 1e-3) return cam;
  const yaw = amount * noise1d(1, t * 18) * DEG;
  const pitch = amount * noise1d(2, t * 18) * DEG;
  const forward = v3Normalize(v3Sub(cam.target, cam.position), [0, 0, -1]);
  const right = v3Normalize(v3Cross(forward, [0, 1, 0]), [1, 0, 0]);
  const up = v3Cross(right, forward);
  const turned = quatRotate(quatMul(quatFromAxisAngle(up, yaw), quatFromAxisAngle(right, pitch)), forward);
  return { ...cam, target: v3Add(cam.position, turned) };
}
function focusDistance(pos, target) {
  const f = v3Normalize(v3Sub(target, pos), [0, 0, -1]);
  return Math.max(0.05, v3Dot(v3Sub(target, pos), f));
}
function cameraAt(t) {
  const b = STORY.beats;
  if (t < b.work) {
    const x = progress(t, 0, b.work);
    const eye = laggedEye(t);
    const pos = v3Add(HELLO_CAMERA, [0.25 * (1 - x), 0.05 * x, 0.35 * (1 - x)]);
    const target = v3Lerp(eye, [0, 0.9, 0.6], 0.35);
    return { position: pos, target, fov: 30, focus: focusDistance(pos, eye), blur: 5.0 };
  }
  if (t < R_START_T) {
    const x = progress(t, b.work, R_START_T);
    const tp = laggedTip(t);
    const cam = orbitCam(v3Lerp([0, 0.75, 0.2], tp, 0.25), 5.4 - 0.4 * x, -42 + 24 * x, 13, 32);
    return { ...cam, focus: focusDistance(cam.position, tp), blur: 8.0 };
  }
  if (t < SHOW_OFF_T) {
    const pos = [1.35, 0.42, 3.15];
    const target = [-0.35, 0.33, WORD_Z];
    return { position: pos, target, fov: 30, focus: focusDistance(pos, target), blur: 12.0 };
  }
  if (t < REACTION_T) {
    const x = progress(t, SHOW_OFF_T, REACTION_T);
    const cam = { position: [3.7 - 0.3 * x, 1.75, 4.4 - 0.3 * x], target: [-0.25, 0.75, 0.25], fov: 36 };
    const shaken = shakeCamera(cam, t);
    return { ...shaken, focus: 5.6, blur: 5.0 };
  }
  if (t < b.recover) {
    const eye = laggedEye(t);
    const pos = GUILTY_CAMERA;
    const target = v3Lerp(eye, [-0.2, 0.6, 0.6], 0.15);
    return { position: pos, target, fov: 28, focus: focusDistance(pos, eye), blur: 14.0 };
  }
  if (t < b.finish) {
    const tp = laggedTip(t);
    const lm = letterWorldAt(STORY.letters[STORY.dropped], t);
    const lPos = [lm[12], lm[13], lm[14]];
    const target = v3Lerp(lPos, tp, 0.4);
    const pos = [2.9, 0.75, 2.9];
    return { position: pos, target: v3Add(target, [0, 0.1, 0]), fov: 34, focus: focusDistance(pos, target), blur: 9.0 };
  }
  if (t < LAST_PLACED_T + 0.3) {
    const x = progress(t, b.finish, LAST_PLACED_T + 0.3);
    const cam = orbitCam([0, 0.55, 0.35], 6.4, 28 - 18 * x, 24 - 4 * x, 32);
    return { ...cam, focus: 6.4, blur: 4.0 };
  }
  const x = smoothstep(LAST_PLACED_T + 0.3, b.end, t);
  const pos = v3Add(FINAL_CAMERA, [0, -0.05 * x, -0.5 * x]);
  const target = [0, 0.92, 0.55];
  return { position: pos, target, fov: 30, focus: FINAL_CAMERA[2] - WORD_Z - 0.5 * x, blur: 6.0 };
}

function isDroppedLostAt(t) {
  const letter = STORY.letters[STORY.dropped];
  const p = letterPhaseAt(letter, t);
  if (p.kind === 'falling') return true;
  if (p.kind === 'still') return !mat4Equal(p.m, letter.slot);
  return false;
}
// ---------------------------------------------------------------- TrueType outlines (same flattening as FFrames)
function parseTTF(buffer) {
  const dv = new DataView(buffer);
  const numTables = dv.getUint16(4);
  const tables = {};
  for (let i = 0; i < numTables; i++) {
    const base = 12 + i * 16;
    let tag = '';
    for (let k = 0; k < 4; k++) tag += String.fromCharCode(dv.getUint8(base + k));
    tables[tag] = { offset: dv.getUint32(base + 8), length: dv.getUint32(base + 12) };
  }
  const head = tables.head.offset;
  const unitsPerEm = dv.getUint16(head + 18);
  const indexToLocFormat = dv.getInt16(head + 50);
  const maxp = tables.maxp.offset;
  const hhea = tables.hhea.offset;
  const numHMetrics = dv.getUint16(hhea + 34);
  const hmtx = tables.hmtx.offset;
  const loca = tables.loca.offset;
  const glyf = tables.glyf.offset;
  const cmap = tables.cmap.offset;
  const nSub = dv.getUint16(cmap + 2);
  let sub12 = -1;
  let sub4 = -1;
  for (let i = 0; i < nSub; i++) {
    const rec = cmap + 4 + i * 8;
    const pid = dv.getUint16(rec);
    const eid = dv.getUint16(rec + 2);
    const off = dv.getUint32(rec + 4);
    const base = cmap + off;
    const fmt = dv.getUint16(base);
    if (fmt === 12 && (sub12 < 0 || pid === 3)) sub12 = base;
    if (fmt === 4 && (sub4 < 0 || (pid === 3 && eid === 1) || pid === 0)) sub4 = base;
  }
  let groups = null;
  let segCount = 0, endCodes = null, startCodes = null, idDeltas = null, idRangeOffsets = null, rangeBase = 0;
  if (sub12 >= 0) {
    const n = dv.getUint32(sub12 + 12);
    groups = [];
    for (let i = 0; i < n; i++) {
      const p = sub12 + 16 + i * 12;
      groups.push([dv.getUint32(p), dv.getUint32(p + 4), dv.getUint32(p + 8)]);
    }
  } else {
    segCount = dv.getUint16(sub4 + 6) >> 1;
    const endBase = sub4 + 14;
    const startBase = endBase + segCount * 2 + 2;
    const deltaBase = startBase + segCount * 2;
    const rangeOffBase = deltaBase + segCount * 2;
    rangeBase = rangeOffBase;
    endCodes = []; startCodes = []; idDeltas = []; idRangeOffsets = [];
    for (let i = 0; i < segCount; i++) {
      endCodes.push(dv.getUint16(endBase + i * 2));
      startCodes.push(dv.getUint16(startBase + i * 2));
      idDeltas.push(dv.getInt16(deltaBase + i * 2));
      idRangeOffsets.push(dv.getUint16(rangeOffBase + i * 2));
    }
  }
  const glyphIndex = (code) => {
    if (groups) {
      for (const [s, e, g] of groups) {
        if (code >= s && code <= e) return g + (code - s);
        if (code < s) break;
      }
      return 0;
    }
    for (let i = 0; i < segCount; i++) {
      if (code >= startCodes[i] && code <= endCodes[i]) {
        if (idRangeOffsets[i] === 0) return (code + idDeltas[i]) & 0xffff;
        const addr = rangeBase + i * 2 + idRangeOffsets[i] + 2 * (code - startCodes[i]);
        const g = dv.getUint16(addr);
        return g ? (g + idDeltas[i]) & 0xffff : 0;
      }
    }
    return 0;
  };
  const glyphRange = (gid) => {
    if (indexToLocFormat === 0) {
      return [dv.getUint16(loca + gid * 2) * 2, dv.getUint16(loca + gid * 2 + 2) * 2];
    }
    return [dv.getUint32(loca + gid * 4), dv.getUint32(loca + gid * 4 + 4)];
  };
  const advanceOf = (gid) => dv.getUint16(hmtx + Math.min(gid, numHMetrics - 1) * 4);
  const rawContours = (gid) => {
    const [o0, o1] = glyphRange(gid);
    if (o0 === o1) return [];
    const off = glyf + o0;
    const nc = dv.getInt16(off);
    if (nc < 0) throw new Error('composite glyph not supported');
    if (nc === 0) return [];
    const endPts = [];
    for (let i = 0; i < nc; i++) endPts.push(dv.getUint16(off + 10 + i * 2));
    let pos = off + 10 + nc * 2;
    const instrLen = dv.getUint16(pos);
    pos += 2 + instrLen;
    const n = endPts[nc - 1] + 1;
    const flags = [];
    while (flags.length < n) {
      const f = dv.getUint8(pos++);
      flags.push(f);
      if (f & 8) {
        const rep = dv.getUint8(pos++);
        for (let k = 0; k < rep; k++) flags.push(f);
      }
    }
    const xs = new Array(n), ys = new Array(n);
    let x = 0;
    for (let i = 0; i < n; i++) {
      const f = flags[i];
      let dx = 0;
      if (f & 2) {
        dx = dv.getUint8(pos++);
        if (!(f & 16)) dx = -dx;
      } else if (!(f & 16)) {
        dx = dv.getInt16(pos);
        pos += 2;
      }
      x += dx;
      xs[i] = x;
    }
    let y = 0;
    for (let i = 0; i < n; i++) {
      const f = flags[i];
      let dy = 0;
      if (f & 4) {
        dy = dv.getUint8(pos++);
        if (!(f & 32)) dy = -dy;
      } else if (!(f & 32)) {
        dy = dv.getInt16(pos);
        pos += 2;
      }
      y += dy;
      ys[i] = y;
    }
    const contours = [];
    let start = 0;
    for (const end of endPts) {
      const pts = [];
      for (let i = start; i <= end; i++) pts.push({ x: xs[i], y: ys[i], on: (flags[i] & 1) !== 0 });
      contours.push(pts);
      start = end + 1;
    }
    return contours;
  };
  const contourPoints = (pts) => {
    const n = pts.length;
    if (n === 0) return [];
    if (n === 1) return [[pts[0].x, pts[0].y]];
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      out.push(a);
      if (!a.on && !b.on) out.push({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, on: true });
    }
    const start = out.findIndex((p) => p.on);
    const rot = out.slice(start).concat(out.slice(0, start));
    const contour = [[rot[0].x, rot[0].y]];
    let i = 1;
    while (i < rot.length) {
      const p = rot[i];
      if (p.on) {
        contour.push([p.x, p.y]);
        i += 1;
      } else {
        const e = rot[(i + 1) % rot.length];
        const p0 = contour[contour.length - 1];
        for (let k = 1; k <= 8; k++) {
          const t = k / 8, u = 1 - t;
          contour.push([
            u * u * p0[0] + 2 * u * t * p.x + t * t * e.x,
            u * u * p0[1] + 2 * u * t * p.y + t * t * e.y,
          ]);
        }
        i += 2;
      }
    }
    return contour;
  };
  const glyph = (ch) => {
    const code = ch.codePointAt(0);
    const gid = glyphIndex(code);
    const contours = rawContours(gid).map((pts) => contourPoints(pts).map(([x, y]) => [x / unitsPerEm, y / unitsPerEm]));
    return { advance: advanceOf(gid) / unitsPerEm, contours };
  };
  return { glyph };
}

function signedArea(points) {
  let s = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    s += a[0] * b[1] - a[1] * b[0];
  }
  return s * 0.5;
}
function pointInPolygon(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) {
      inside = !inside;
    }
  }
  return inside;
}
function shapesFromContours(contours) {
  const areas = contours.map(signedArea);
  let largest = null;
  for (const a of areas) if (largest === null || Math.abs(a) > Math.abs(largest)) largest = a;
  if (largest === null) return [];
  const shapes = [];
  const holes = [];
  for (let i = 0; i < contours.length; i++) {
    if ((areas[i] > 0) === (largest > 0)) shapes.push({ area: Math.abs(areas[i]), shape: { outer: contours[i], holes: [] } });
    else holes.push(contours[i]);
  }
  for (const hole of holes) {
    let best = null;
    for (const s of shapes) {
      if (!pointInPolygon(hole[0], s.shape.outer)) continue;
      if (best === null || s.area < best.area) best = s;
    }
    if (best) best.shape.holes.push(hole);
  }
  return shapes.map((s) => s.shape);
}

function makeExtrudeKit(T) {
  const cleanContours = (shape) => {
    const clean = (contour) => {
      const c = [];
      for (const p of contour) {
        const last = c[c.length - 1];
        if (!last || (last[0] - p[0]) ** 2 + (last[1] - p[1]) ** 2 >= 1e-12) c.push([p[0], p[1]]);
      }
      if (c.length >= 2) {
        const f = c[0], l = c[c.length - 1];
        if ((f[0] - l[0]) ** 2 + (f[1] - l[1]) ** 2 < 1e-12) c.pop();
      }
      return c;
    };
    const out = [];
    const outer = clean(shape.outer);
    if (outer.length < 3) return null;
    if (signedArea(outer) <= 0) outer.reverse();
    out.push(outer);
    for (const holeRaw of shape.holes) {
      const hole = clean(holeRaw);
      if (hole.length < 3) continue;
      if (signedArea(hole) > 0) hole.reverse();
      out.push(hole);
    }
    return out;
  };
  const insetPoint = (c, i, amount) => {
    if (amount === 0) return c[i];
    const n = c.length;
    const prev = c[(i + n - 1) % n];
    const cur = c[i];
    const next = c[(i + 1) % n];
    const perp = (x, y) => [-y, x];
    const n0raw = perp(cur[0] - prev[0], cur[1] - prev[1]);
    const n1raw = perp(next[0] - cur[0], next[1] - cur[1]);
    const n0 = v2Normalize(n0raw[0], n0raw[1]);
    const n1 = v2Normalize(n1raw[0], n1raw[1]);
    const m0 = v2Normalize(n0[0] + n1[0], n0[1] + n1[1]);
    const miter = m0[0] === 0 && m0[1] === 0 ? n1 : m0;
    const dot = Math.max(0.25, miter[0] * n1[0] + miter[1] * n1[1]);
    return [cur[0] + miter[0] * (amount / dot), cur[1] + miter[1] * (amount / dot)];
  };
  return function extrudeGeo(shape, depth, bevelIn, bevelSegmentsIn = 3) {
    const contours = cleanContours(shape);
    if (!contours) return null;
    const half = Math.abs(depth) * 0.5;
    const bevel = Math.max(0, Math.min(bevelIn, half));
    const bs = bevel > 0 ? Math.max(1, bevelSegmentsIn) : 0;
    const ring = (k, back) => {
      const a = bs === 0 ? Math.PI / 2 : (k / bs) * (Math.PI / 2);
      const sin = Math.sin(a), cos = Math.cos(a);
      return {
        inset: bevel * (1 - sin),
        z: back ? -half + bevel - bevel * cos : half - bevel + bevel * cos,
        nz: back ? -cos : cos,
        nxy: sin,
      };
    };
    const rings = [];
    for (let k = 0; k <= bs; k++) rings.push(ring(k, false));
    for (let k = bs; k >= 0; k--) rings.push(ring(k, true));
    const pos = [], nrm = [], uv = [], idx = [];
    const addVertex = (x, y, z, nx, ny, nz, u, v) => {
      pos.push(x, y, z); nrm.push(nx, ny, nz); uv.push(u, v);
    };
    for (const c of contours) {
      let perimeter = 0;
      for (let i = 0; i < c.length; i++) {
        const j = (i + 1) % c.length;
        perimeter += Math.hypot(c[j][0] - c[i][0], c[j][1] - c[i][1]);
      }
      perimeter = Math.max(perimeter, 1e-6);
      let along = 0;
      for (let i = 0; i < c.length; i++) {
        const j = (i + 1) % c.length;
        const dx = c[j][0] - c[i][0], dy = c[j][1] - c[i][1];
        const outw = v2Normalize(dy, -dx);
        const edgeLen = Math.hypot(dx, dy);
        const base = pos.length / 3;
        for (let r = 0; r < rings.length; r++) {
          const rg = rings[r];
          const nx = outw[0] * rg.nxy, ny = outw[1] * rg.nxy, nz = rg.nz;
          const nl = Math.hypot(nx, ny, nz);
          const onx = nl > 0 ? nx / nl : 0, ony = nl > 0 ? ny / nl : 0, onz = nl > 0 ? nz / nl : 1;
          const p0 = insetPoint(c, i, rg.inset);
          const p1 = insetPoint(c, j, rg.inset);
          const v = r / (rings.length - 1);
          addVertex(p0[0], p0[1], rg.z, onx, ony, onz, along / perimeter, v);
          addVertex(p1[0], p1[1], rg.z, onx, ony, onz, (along + edgeLen) / perimeter, v);
        }
        along += edgeLen;
        for (let r = 0; r < rings.length - 1; r++) {
          const a = base + r * 2;
          idx.push(a + 2, a + 3, a + 1, a + 2, a + 1, a);
        }
      }
    }
    const insets = contours.map((c) => c.map((_, i) => insetPoint(c, i, bevel)));
    const outerPoly = insets[0];
    const holePolys = insets.slice(1);
    const flat = [];
    for (const c of insets) for (const p of c) flat.push(new T.Vector2(p[0], p[1]));
    let faces = [];
    try {
      faces = T.ShapeUtils.triangulateShape(
        outerPoly.map((p) => new T.Vector2(p[0], p[1])),
        holePolys.map((h) => h.map((p) => new T.Vector2(p[0], p[1]))),
      );
    } catch (e) {
      faces = [];
    }
    if (!faces || faces.length === 0) {
      for (let i = 1; i < outerPoly.length - 1; i++) faces.push([0, i, i + 1]);
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of flat) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const sx = Math.max(maxX - minX, 1e-6), sy = Math.max(maxY - minY, 1e-6);
    for (const [z, nz] of [[half, 1], [-half, -1]]) {
      for (const tri of faces) {
        let a = flat[tri[0]], b = flat[tri[1]], c = flat[tri[2]];
        if (!a || !b || !c) continue;
        const crossZ = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
        if ((nz > 0 && crossZ < 0) || (nz < 0 && crossZ > 0)) { const tmp = b; b = c; c = tmp; }
        const base = pos.length / 3;
        for (const p of [a, b, c]) addVertex(p.x, p.y, z, 0, 0, nz, (p.x - minX) / sx, 1 - (p.y - minY) / sy);
        idx.push(base, base + 1, base + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  };
}

function makeGeometryKit(T, font) {
  const extrudeGeo = makeExtrudeKit(T);
  const merge = (geos) => {
    const list = geos.filter((g) => g && g.getAttribute('position') && g.getAttribute('position').count > 0);
    if (list.length === 0) return new T.BufferGeometry();
    if (list.length === 1) return list[0];
    const out = mergeGeometries(list, false);
    if (!out) throw new Error('mergeGeometries failed');
    return out;
  };
  const roundedBox = (w, h, d, radius, segments) => {
    const hx = Math.abs(w) * 0.5, hy = Math.abs(h) * 0.5, hz = Math.abs(d) * 0.5;
    const r = Math.max(0, Math.min(radius, Math.min(hx, hy, hz)));
    const ix = hx - r, iy = hy - r, iz = hz - r;
    const segs = Math.max(1, Math.round(segments));
    const axisCoords = (h) => {
      if (r <= 0) return [-h, h];
      const inner = h - r;
      const step = (k) => r * Math.tan(((k / segs) * Math.PI) / 4);
      const coords = [];
      for (let k = segs; k >= 1; k--) coords.push(-inner - step(k));
      coords.push(-inner);
      if (inner > 1e-6) coords.push(inner);
      for (let k = 1; k <= segs; k++) coords.push(inner + step(k));
      return coords;
    };
    const faces = [
      [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
      [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
      [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
      [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
      [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
      [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    ];
    const pos = [], nrm = [], uv = [], idx = [];
    for (const [n, u, v] of faces) {
      const hn = Math.abs(n[0]) * hx + Math.abs(n[1]) * hy + Math.abs(n[2]) * hz;
      const hu = Math.abs(u[0]) * hx + Math.abs(u[1]) * hy + Math.abs(u[2]) * hz;
      const hv = Math.abs(v[0]) * hx + Math.abs(v[1]) * hy + Math.abs(v[2]) * hz;
      const us = axisCoords(hu), vs = axisCoords(hv);
      const base = pos.length / 3;
      const su = Math.max(2 * hu, 1e-9), sv = Math.max(2 * hv, 1e-9);
      for (const cv of vs) {
        for (const cu of us) {
          let px = n[0] * hn + u[0] * cu + v[0] * cv;
          let py = n[1] * hn + u[1] * cu + v[1] * cv;
          let pz = n[2] * hn + u[2] * cu + v[2] * cv;
          let nx = n[0], ny = n[1], nz = n[2];
          if (r > 0) {
            const cx = clamp(px, -ix, ix), cy = clamp(py, -iy, iy), cz = clamp(pz, -iz, iz);
            const dx = px - cx, dy = py - cy, dz = pz - cz;
            const len = Math.hypot(dx, dy, dz);
            if (len > 1e-9) {
              nx = dx / len; ny = dy / len; nz = dz / len;
              px = cx + nx * r; py = cy + ny * r; pz = cz + nz * r;
            }
          }
          pos.push(px, py, pz); nrm.push(nx, ny, nz);
          uv.push((cu + hu) / su, 1 - (cv + hv) / sv);
        }
      }
      const cols = us.length, rows = vs.length;
      for (let j = 0; j < rows - 1; j++) {
        for (let i = 0; i < cols - 1; i++) {
          const a = base + j * cols + i;
          idx.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  };
  const floor = (w, d) => {
    const pos = [-w / 2, 0, d / 2, w / 2, 0, d / 2, w / 2, 0, -d / 2, -w / 2, 0, -d / 2];
    const nrm = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    const uv = [pos[0], pos[2], pos[3], pos[5], pos[6], pos[8], pos[9], pos[11]];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  };
  const cuboid = (w, h, d) => roundedBox(w, h, d, 0, 1);
  const cylinder = (rt, rb, h, seg) => new T.CylinderGeometry(rt, rb, h, seg);
  const sphere = (r, ws, hs) => new T.SphereGeometry(r, ws, hs);
  const torus = (r, tube, rs, ts) => new T.TorusGeometry(r, tube, rs, ts);
  const lathe = (points, segmentsIn) => {
    const segments = Math.max(3, segmentsIn);
    const n = points.length;
    if (n < 2) return new T.BufferGeometry();
    const segNormal = (i) => {
      const dx = points[i + 1][0] - points[i][0];
      const dy = points[i + 1][1] - points[i][1];
      return v2Normalize(dy, -dx);
    };
    const maxAngle = 35 * DEG;
    const profile = [];
    profile.push({ p: points[0], n: segNormal(0) });
    for (let i = 1; i < n - 1; i++) {
      const a = segNormal(i - 1), b = segNormal(i);
      const az = a[0] === 0 && a[1] === 0;
      const bz = b[0] === 0 && b[1] === 0;
      let angle = 0;
      if (!az && !bz) angle = Math.acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1));
      if (az || bz || angle > maxAngle) {
        profile.push({ p: points[i], n: az ? b : a });
        profile.push({ p: points[i], n: bz ? a : b });
      } else {
        const s = v2Normalize(a[0] + b[0], a[1] + b[1]);
        profile.push({ p: points[i], n: s[0] === 0 && s[1] === 0 ? a : s });
      }
    }
    profile.push({ p: points[n - 1], n: segNormal(n - 2) });
    const along = [0];
    for (let j = 1; j < profile.length; j++) {
      along[j] = along[j - 1] + Math.hypot(profile[j].p[0] - profile[j - 1].p[0], profile[j].p[1] - profile[j - 1].p[1]);
    }
    const total = Math.max(along[profile.length - 1], 1e-30);
    const pos = [], nrm = [], uv = [], idx = [];
    const cols = profile.length;
    for (let i = 0; i <= segments; i++) {
      const phi = (i / segments) * TAU;
      const sin = Math.sin(phi), cos = Math.cos(phi);
      for (let j = 0; j < cols; j++) {
        const p = profile[j].p, nn = profile[j].n;
        pos.push(p[0] * sin, p[1], p[0] * cos);
        const nx = nn[0] * sin, ny = nn[1], nz = nn[0] * cos;
        const l = Math.hypot(nx, ny, nz);
        nrm.push(l > 0 ? nx / l : 0, l > 0 ? ny / l : 1, l > 0 ? nz / l : 0);
        uv.push(i / segments, 1 - along[j] / total);
      }
    }
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < cols - 1; j++) {
        if (profile[j].p[0] === profile[j + 1].p[0] && profile[j].p[1] === profile[j + 1].p[1]) continue;
        const a = j + i * cols;
        idx.push(a, a + cols, a + 1, a + cols + 1, a + 1, a + cols);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  };
  const tube = (path, radius, radialIn) => {
    const rs = Math.max(3, radialIn);
    if (path.length < 2) return new T.BufferGeometry();
    const tangents = path.map((_, i) => {
      const a = path[Math.max(0, i - 1)];
      const b = path[Math.min(path.length - 1, i + 1)];
      return v3Normalize(v3Sub(b, a), [0, 1, 0]);
    });
    const t0 = tangents[0];
    const ax = Math.abs(t0[0]), ay = Math.abs(t0[1]), az = Math.abs(t0[2]);
    const refv = ax <= ay && ax <= az ? [1, 0, 0] : ay <= az ? [0, 1, 0] : [0, 0, 1];
    let normal = v3Normalize(v3Cross(refv, t0), [1, 0, 0]);
    const pos = [], nrm = [], uv = [], idx = [];
    for (let i = 0; i < path.length; i++) {
      if (i > 0) {
        const axis = v3Cross(tangents[i - 1], tangents[i]);
        const l2 = v3Dot(axis, axis);
        if (l2 > 1e-10) {
          const angle = Math.acos(clamp(v3Dot(tangents[i - 1], tangents[i]), -1, 1));
          normal = quatRotate(quatFromAxisAngle(v3Scale(axis, 1 / Math.sqrt(l2)), angle), normal);
        }
      }
      const binormal = v3Cross(tangents[i], normal);
      for (let j = 0; j <= rs; j++) {
        const a = (j / rs) * TAU;
        const nx = normal[0] * Math.cos(a) + binormal[0] * Math.sin(a);
        const ny = normal[1] * Math.cos(a) + binormal[1] * Math.sin(a);
        const nz = normal[2] * Math.cos(a) + binormal[2] * Math.sin(a);
        const nl = Math.hypot(nx, ny, nz);
        const ux = nx / nl, uy = ny / nl, uz = nz / nl;
        pos.push(path[i][0] + ux * radius, path[i][1] + uy * radius, path[i][2] + uz * radius);
        nrm.push(ux, uy, uz);
        uv.push(i / (path.length - 1), 1 - j / rs);
      }
    }
    const cols = rs + 1;
    for (let j = 0; j < path.length - 1; j++) {
      for (let i = 0; i < rs; i++) {
        const a = j * cols + i;
        idx.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  };
  const textShapes = (text, size) => {
    const glyphs = [];
    let pen = 0;
    for (const ch of text) {
      const g = font.glyph(ch);
      const contours = g.contours.map((c) => c.map(([x, y]) => [x * size, y * size]));
      glyphs.push({ ch, originX: pen, advance: g.advance * size, shapes: shapesFromContours(contours) });
      pen += g.advance * size;
    }
    return glyphs;
  };
  const textGlyphs = (text, size, depth, bevel) => textShapes(text, size).map((g) => {
    const parts = g.shapes.map((s) => extrudeGeo(s, depth, bevel, 2)).filter(Boolean);
    return { ch: g.ch, originX: g.originX, advance: g.advance, geometry: merge(parts) };
  });
  const text = (text, size, depth, bevel) => {
    const parts = textGlyphs(text, size, depth, bevel).map((g) => {
      g.geometry.translate(g.originX, 0, 0);
      return g.geometry;
    });
    return merge(parts);
  };
  const mirrorX = (g) => {
    const out = g.clone();
    out.scale(-1, 1, 1);
    const idx = out.getIndex();
    if (idx) {
      const arr = idx.array;
      for (let i = 0; i < arr.length; i += 3) {
        const tmp = arr[i + 1]; arr[i + 1] = arr[i + 2]; arr[i + 2] = tmp;
      }
      idx.needsUpdate = true;
    }
    return out;
  };
  const boundsCenter = (g) => {
    g.computeBoundingBox();
    const b = g.boundingBox;
    return [(b.min.x + b.max.x) * 0.5, (b.min.y + b.max.y) * 0.5, (b.min.z + b.max.z) * 0.5];
  };
  const applyQuat = (g, q) => {
    const m = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion(q[0], q[1], q[2], q[3]));
    g.applyMatrix4(m);
    return g;
  };
  return {
    merge, roundedBox, cuboid, floor, cylinder, sphere, torus, lathe, tube,
    extrude: extrudeGeo, text, textGlyphs, textShapes, mirrorX, boundsCenter, applyQuat,
  };
}

// ---------------------------------------------------------------- studio environment (FFrames lab studio)
const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hexLinear = (hex) => {
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
};
const mulColor = (c, s) => [c[0] * s, c[1] * s, c[2] * s];
const mixColor = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smoothstepJS = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const studCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const studDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function labStudio() {
  const softbox = (dirRaw, wDeg, hDeg, color) => {
    const d = v3Normalize(dirRaw, [0, 1, 0]);
    const u = v3Normalize(studCross(d, [0, 1, 0]), [1, 0, 0]);
    const v = studCross(u, d);
    return { dir: d, u, v, hx: (wDeg * DEG) / 2, hy: (hDeg * DEG) / 2, color };
  };
  return {
    sky: hexLinear(0xeef0f2),
    horizon: hexLinear(0xc9ccd0),
    ground: hexLinear(0x6a6c70),
    softboxes: [
      softbox([-0.35, 1.0, 0.0], 12.0, 70.0, [3.2, 3.2, 3.2]),
      softbox([0.35, 1.0, 0.0], 12.0, 70.0, [3.2, 3.2, 3.2]),
      softbox([0.0, 0.5, 0.85], 70.0, 10.0, mulColor(hexLinear(0xfff1e0), 1.6)),
      softbox([-1.0, 0.18, -0.3], 8.0, 40.0, mulColor(hexLinear(0xdde8ff), 1.4)),
    ],
  };
}
function studioRadianceJS(studio, dir) {
  const soft = 0.015;
  const y = dir[1];
  let color = y >= 0
    ? mixColor(studio.horizon, studio.sky, smoothstepJS(0, 0.08 + 0.35, y))
    : mixColor(studio.horizon, studio.ground, smoothstepJS(0, 0.08, -y));
  for (const b of studio.softboxes) {
    const d = studDot(dir, b.dir);
    if (d <= -0.2) continue;
    const a = b.hx + soft, bb = b.hy + soft;
    if (Math.max(a, bb) < Math.PI / 2 && d <= Math.max(0, Math.cos(Math.hypot(a, bb)))) continue;
    const inside = (angle, half) => 1 - smoothstepJS(half - soft * 0.5, half + soft, angle);
    const au = Math.abs(Math.atan2(studDot(dir, b.u), d));
    const av = Math.abs(Math.atan2(studDot(dir, b.v), d));
    const mask = inside(au, b.hx) * inside(av, b.hy);
    if (mask > 0) {
      const energy = (b.hx * b.hy) / ((b.hx + soft * 0.75) * (b.hy + soft * 0.75));
      color = [
        color[0] + b.color[0] * mask * energy,
        color[1] + b.color[1] * mask * energy,
        color[2] + b.color[2] * mask * energy,
      ];
    }
  }
  return color;
}
function makeLabEnvironment(T) {
  const studio = labStudio();
  const W = 512, H = 256;
  const data = new Uint16Array(W * H * 4);
  const toHalf = T.DataUtils.toHalfFloat;
  for (let y = 0; y < H; y++) {
    const lat = (((y + 0.5) / H) - 0.5) * Math.PI;
    const cl = Math.cos(lat), sy = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const lon = (((x + 0.5) / W) - 0.5) * TAU;
      const dir = [cl * Math.cos(lon), sy, cl * Math.sin(lon)];
      const c = studioRadianceJS(studio, dir);
      const i = (y * W + x) * 4;
      data[i] = toHalf(c[0]); data[i + 1] = toHalf(c[1]); data[i + 2] = toHalf(c[2]); data[i + 3] = toHalf(1);
    }
  }
  const tex = new T.DataTexture(data, W, H, T.RGBAFormat, T.HalfFloatType);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.colorSpace = T.LinearSRGBColorSpace;
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- lab (lab.rs)
function buildLab(T, kit, textures, envTex, smoothstepFn, width, height) {
  const {merge, roundedBox, cuboid, floor, sphere, torus, cylinder} = kit;
  const addMesh = (geo, mat, opts = {}) => {
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = opts.cast !== false;
    mesh.receiveShadow = opts.receive !== false;
    if (opts.position) mesh.position.set(...opts.position);
    return mesh;
  };
  const group = new T.Group();

  const planarUniforms = {
    tPlanar: {value: null},
    uPlanarMatrix: {value: new T.Matrix4()},
    uPlanarStrength: {value: 0},
    uPlanarResolution: {value: new T.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5)))},
  };
  const floorMat = new T.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 1.0,
    envMapIntensity: 0.9,
    map: textures.floorColor,
    normalMap: textures.floorNormal,
    normalScale: new T.Vector2(1, -1),
    aoMap: textures.floorAoRough,
    aoMapIntensity: 1.0,
    roughnessMap: textures.floorAoRough,
  });
  const planarChunk = T.ShaderChunk.envmap_physical_pars_fragment.replace(
    'return envMapColor.rgb * envMapIntensity;',
    `vec3 envRadiance = envMapColor.rgb * envMapIntensity;
			vec4 planarColor = samplePlanarReflection(vPlanarCoord.xy / max(vPlanarCoord.w, 1e-6), roughness);
			vec3 planarRadiance = planarColor.rgb + envRadiance * (1.0 - planarColor.a);
			return mix(envRadiance, planarRadiance, uPlanarStrength);`
  );
  floorMat.onBeforeCompile = (shader) => {
    shader.uniforms.tPlanar = planarUniforms.tPlanar;
    shader.uniforms.uPlanarMatrix = planarUniforms.uPlanarMatrix;
    shader.uniforms.uPlanarStrength = planarUniforms.uPlanarStrength;
    shader.uniforms.uPlanarResolution = planarUniforms.uPlanarResolution;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uPlanarMatrix;\nvarying vec4 vPlanarCoord;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlanarCoord = uPlanarMatrix * modelMatrix * vec4(position, 1.0);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tPlanar;
uniform float uPlanarStrength;
uniform vec2 uPlanarResolution;
varying vec4 vPlanarCoord;
vec4 samplePlanarReflection(vec2 uv, float roughness) {
  float lod = sqrt(clamp(roughness, 0.0, 1.0)) * 5.0;
  return textureLod(tPlanar, uv, lod);
}`)
      .replace('#include <envmap_physical_pars_fragment>', planarChunk);
  };
  floorMat.customProgramCacheKey = () => 'arm-floor-planar';
  const floorGeo = floor(60, 60);
  floorGeo.setAttribute('uv1', floorGeo.getAttribute('uv').clone());
  const floorMesh = addMesh(floorGeo, floorMat, {cast: false, receive: true});
  group.add(floorMesh);

  // Robot cell paint
  const stripGeo = (a, b, width) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const dirx = dx / len, dirz = dz / len;
    const angle = Math.atan2(dirz, dirx);
    const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
    const g = floor(len, width);
    g.rotateY(-angle);
    g.translate(mid[0], 0.003, mid[1]);
    const pos = g.getAttribute('position');
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i);
      uv[i * 2 + 1] = pos.getZ(i);
    }
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    return g;
  };
  const hazardMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.55,
    map: textures.hazard,
  });
  const [x0, x1, z0, z1] = [-2.9, 2.9, -2.15, 2.35];
  const border = merge([
    stripGeo([x0, z0], [x1, z0], 0.14),
    stripGeo([x0, z1], [x1, z1], 0.14),
    stripGeo([x0, z0 - 0.07], [x0, z1 + 0.07], 0.14),
    stripGeo([x1, z0 - 0.07], [x1, z1 + 0.07], 0.14),
  ]);
  group.add(addMesh(border, hazardMat, {cast: false, receive: true}));

  const paintMat = new T.MeshStandardMaterial({color: 0xf3f3f0, metalness: 0, roughness: 0.6});
  const dashes = [];
  for (let i = 0; i < 48; i++) {
    if (i % 2 !== 0) continue;
    const a0 = (i / 48) * TAU, a1 = ((i + 1) / 48) * TAU;
    dashes.push(stripGeo([Math.sin(a0) * 2.05, Math.cos(a0) * 2.05], [Math.sin(a1) * 2.05, Math.cos(a1) * 2.05], 0.035));
  }
  group.add(addMesh(merge(dashes), paintMat, {cast: false, receive: true}));

  const ringGeo = new T.RingGeometry(0.62, 0.66, 96);
  ringGeo.rotateX(-Math.PI / 2);
  ringGeo.translate(0, 0.003, 0);
  group.add(addMesh(ringGeo, paintMat, {cast: false, receive: true}));

  const stencils = [];
  const addStencil = (text, size, at, yaw) => {
    const g = kit.text(text, size, 0.002, 0);
    g.computeBoundingBox();
    const c = kit.boundsCenter(g);
    g.translate(-c[0], -c[1], 0);
    g.rotateX(-Math.PI / 2);
    g.rotateY(yaw);
    g.translate(at[0], 0.003, at[2]);
    stencils.push(g);
  };
  addStencil('R-07', 0.22, [1.15, 0, -0.75], -30 * DEG);
  addStencil('OUTPUT', 0.13, [1.95, 0, 1.95], 0);
  addStencil('PARTS', 0.13, [2.1, 0, -1.85], 0);
  addStencil('KEEP CLEAR', 0.11, [0, 0, 2.6], 0);
  group.add(addMesh(merge(stencils), paintMat, {cast: false, receive: true}));

  const tray = merge([
    stripGeo([-1.75, 0.95], [1.75, 0.95], 0.025),
    stripGeo([-1.75, 1.55], [1.75, 1.55], 0.025),
    stripGeo([-1.75, 0.94], [-1.75, 1.56], 0.025),
    stripGeo([1.75, 0.94], [1.75, 1.56], 0.025),
  ]);
  group.add(addMesh(tray, paintMat, {cast: false, receive: true}));

  const gridGeo = floor(3.45, 0.55);
  gridGeo.translate(0, 0.0025, 1.25);
  {
    const pos = gridGeo.getAttribute('position');
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i); uv[i * 2 + 1] = pos.getZ(i); }
    gridGeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  }
  const gridMat = new T.MeshStandardMaterial({color: 0xffffff, metalness: 0, roughness: 0.7, map: textures.grid});
  group.add(addMesh(gridGeo, gridMat, {cast: false, receive: true}));

  const wallMat = new T.MeshStandardMaterial({color: 0xc9ccd0, metalness: 0, roughness: 0.8});
  group.add(addMesh(cuboid(30, 7, 0.3).translate(0, 3.5, -9), wallMat, {cast: false, receive: true}));
  group.add(addMesh(cuboid(0.3, 7, 30).translate(-9, 3.5, 0), wallMat, {cast: false, receive: true}));
  const seams = [];
  for (let i = -6; i <= 6; i++) seams.push(cuboid(0.03, 7, 0.04).translate(i * 2.4, 3.5, -8.84));
  const seamMat = new T.MeshStandardMaterial({color: 0xb9bcc0, metalness: 0, roughness: 0.7});
  group.add(addMesh(merge(seams), seamMat, {cast: false, receive: false}));

  const strips = merge([
    roundedBox(16, 0.12, 0.05, 0.02, 1).translate(0, 2.6, -8.82),
    roundedBox(0.05, 0.12, 16, 0.02, 1).translate(-8.82, 2.6, 0),
  ]);
  const stripMat = new T.MeshStandardMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.5, emissive: 0xfff4e6, emissiveIntensity: 0,
  });
  group.add(addMesh(strips, stripMat, {cast: false, receive: false}));

  const benchTopMat = new T.MeshStandardMaterial({color: 0xd7d9dc, metalness: 0, roughness: 0.5});
  const benchBaseMat = new T.MeshStandardMaterial({color: 0xb4b8bd, metalness: 0, roughness: 0.6});
  const screenMat = new T.MeshStandardMaterial({
    color: 0x1b1c1f, metalness: 0, roughness: 0.15,
    emissive: 0xffffff, emissiveIntensity: 1.2, emissiveMap: textures.screen,
  });
  for (const bx of [-4.5, 3.2]) {
    group.add(addMesh(roundedBox(2.6, 0.06, 0.8, 0.02, 2).translate(bx, 0.92, -7.9), benchTopMat));
    group.add(addMesh(roundedBox(2.5, 0.85, 0.7, 0.03, 2).translate(bx, 0.44, -7.95), benchBaseMat));
    group.add(addMesh(roundedBox(0.5, 0.35, 0.05, 0.02, 2).translate(bx - 0.6, 1.2, -8.1), screenMat));
  }

  const shelfParts = [];
  for (const y of [0.3, 0.82, 1.34, 1.86]) shelfParts.push(cuboid(4.5, 0.03, 0.5).translate(-0.6, y, -8.58));
  for (const x of [-2.85, -0.6, 1.65]) shelfParts.push(cuboid(0.04, 2.0, 0.5).translate(x, 1.0, -8.58));
  const shelfMat = new T.MeshStandardMaterial({color: 0x8d9196, metalness: 1, roughness: 0.45});
  group.add(addMesh(merge(shelfParts), shelfMat, {cast: false, receive: true}));

  const binColors = [0x2f6fd0, 0x2f6fd0, 0x2f6fd0, 0xf2bd00, 0xd8422b, 0x9ea3a8];
  const binMatrices = [];
  const binColorList = [];
  const rowYs = [0.3, 0.82, 1.34, 1.86];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 10; i++) {
      if (hash(row * 31 + i * 7 + 3) <= 0.12) continue;
      const x = -2.6 + i * 0.445 + (i >= 5 ? 0.04 : 0);
      const y = rowYs[row] + 0.015 + 0.13;
      const pick = Math.floor(hash(row * 13 + i * 5 + 1) * binColors.length);
      binMatrices.push([x, y, -8.55]);
      binColorList.push(binColors[pick]);
    }
  }
  const binGeo = roundedBox(0.4, 0.26, 0.42, 0.02, 2);
  const binMat = new T.MeshStandardMaterial({color: 0xffffff, metalness: 0, roughness: 0.55});
  const bins = new T.InstancedMesh(binGeo, binMat, binMatrices.length);
  bins.castShadow = false;
  bins.receiveShadow = true;
  const dummy = new T.Object3D();
  binMatrices.forEach((p, i) => {
    dummy.position.set(p[0], p[1], p[2]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bins.setMatrixAt(i, dummy.matrix);
    bins.setColorAt(i, new T.Color(binColorList[i]));
  });
  bins.instanceMatrix.needsUpdate = true;
  if (bins.instanceColor) bins.instanceColor.needsUpdate = true;
  group.add(bins);

  // The letter rack
  const rackBaseMat = new T.MeshStandardMaterial({color: 0x34363b, metalness: 1, roughness: 0.45});
  group.add(addMesh(roundedBox(4.3, 0.02, 0.36, 0.008, 2).translate(0, 0.01, RACK_Z), rackBaseMat));
  const aluMat = new T.MeshStandardMaterial({color: 0xc9ccd1, metalness: 1, roughness: 0.32});
  const capMat = new T.MeshStandardMaterial({color: 0x5b5e64, metalness: 1, roughness: 0.5});
  for (const z of [RACK_Z - 0.14, RACK_Z + 0.14]) {
    group.add(addMesh(roundedBox(4.2, 0.04, 0.04, 0.006, 2).translate(0, 0.12, z), aluMat));
    group.add(addMesh(roundedBox(4.2, 0.006, 0.012, 0.002, 1).translate(0, 0.142, z), capMat));
  }
  const posts = [];
  for (let i = 0; i < 8; i++) {
    const x = -1.82 + i * 0.52;
    for (const z of [RACK_Z - 0.14, RACK_Z + 0.14]) {
      posts.push(roundedBox(0.04, 0.12, 0.04, 0.006, 1).translate(x, 0.06, z));
    }
  }
  group.add(addMesh(merge(posts), aluMat));

  // Lights
  const key = new T.DirectionalLight(0xfff6ea, 0.0);
  key.position.set(1.8, 7.0, 4.0);
  key.target.position.set(0, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(3072, 3072);
  key.shadow.intensity = 0.95;
  key.shadow.radius = 3.5;
  key.shadow.bias = -0.0006;
  {
    const box = new T.Box3(new T.Vector3(-3.2, 0, -2.2), new T.Vector3(3.2, 3.2, 2.6));
    fitArmShadow(T, key, box);
  }
  group.add(key);
  group.add(key.target);

  const fill = new T.DirectionalLight(0xcfe0ff, 0.0);
  fill.position.set(-4.0, 3.0, -2.0);
  fill.target.position.set(0, 0, 0);
  fill.castShadow = false;
  group.add(fill);
  group.add(fill.target);

  const ambient = new T.HemisphereLight(0xf2f4f6, 0x8a8680, 0.0);
  group.add(ambient);

  return {group, key, fill, ambient, stripMat, floorMesh, planarUniforms};
}

function fitArmShadow(T, light, box) {
  const dir = new T.Vector3().subVectors(light.target.position, light.position).normalize();
  const up = Math.abs(dir.y) > 0.99 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0);
  const right = new T.Vector3().crossVectors(dir, up).normalize();
  const upv = new T.Vector3().crossVectors(right, dir).normalize();
  const corners = [];
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) corners.push(new T.Vector3(x, y, z));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of corners) {
    const px = p.dot(right), py = p.dot(upv);
    minX = Math.min(minX, px); maxX = Math.max(maxX, px);
    minY = Math.min(minY, py); maxY = Math.max(maxY, py);
  }
  const pad = Math.max(maxX - minX, maxY - minY) * 0.02 + 1e-3;
  const extent = Math.max(maxX - minX, maxY - minY) + pad * 2;
  const midX = (minX + maxX) * 0.5, midY = (minY + maxY) * 0.5;
  const cam = light.shadow.camera;
  cam.left = midX - extent / 2;
  cam.right = midX + extent / 2;
  cam.bottom = midY - extent / 2;
  cam.top = midY + extent / 2;
  cam.near = 0.1;
  cam.far = 50;
  cam.updateProjectionMatrix();
}

// ---------------------------------------------------------------- the arm (arm.rs)
function buildArm(T, kit, font) {
  const {merge, roundedBox, cuboid, floor, cylinder, sphere, torus, lathe, tube, extrude, text} = kit;
  const std = (color, roughness, extra = {}) => new T.MeshStandardMaterial({color, metalness: 0, roughness, ...extra});
  const metal = (color, roughness) => new T.MeshStandardMaterial({color, metalness: 1.0, roughness});
  const p = {
    white: new T.MeshPhysicalMaterial({color: 0xeeeeea, metalness: 0, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.05}),
    graphite: metal(0x2c2d31, 0.38),
    chrome: metal(0xe0e3e7, 0.1),
    rubber: std(0x151517, 0.85),
    dark: metal(0x18191b, 0.55),
    yellow: std(0xf2bd00, 0.45),
    glass: new T.MeshPhysicalMaterial({
      color: 0x05070a, metalness: 0, roughness: 0.03, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.6,
    }),
  };
  const addMesh = (parent, geo, mat, cast = true, receive = true) => {
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  };
  const quatApply = (g, q) => {
    g.applyQuaternion(new T.Quaternion(q[0], q[1], q[2], q[3]));
    return g;
  };

  const hull = convexHull;
  const sidePlate = (shape, thickness, bevel, x) => {
    const flipped = shape.map(([px, py]) => [-px, py]);
    const g = extrude({outer: flipped, holes: []}, thickness, bevel, 3);
    g.rotateY(Math.PI / 2);
    g.translate(x, 0, 0);
    return g;
  };
  const axle = (radius, length, x, y, z) => cylinder(radius, radius, length, 48).rotateZ(Math.PI / 2).translate(x, y, z);
  const rod = (radius, length, center, axis, segments) => {
    const g = cylinder(radius, radius, length, segments);
    quatApply(g, quatFromRotationArc([0, 1, 0], axis));
    g.translate(center[0], center[1], center[2]);
    return g;
  };
  const boltCircle = (count, radius, bolt, center, normal) => {
    const head = merge([
      cylinder(bolt * 1.35, bolt * 1.35, bolt * 0.25, 16).translate(0, bolt * 0.12, 0),
      cylinder(bolt, bolt, bolt * 0.8, 6).translate(0, bolt * 0.62, 0),
    ]);
    const q = quatFromRotationArc([0, 1, 0], normal);
    const parts = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      const g = head.clone();
      g.translate(Math.cos(a) * radius, 0, Math.sin(a) * radius);
      quatApply(g, q);
      g.translate(center[0], center[1], center[2]);
      parts.push(g);
    }
    return merge(parts);
  };
  const fins = (count, radius, from, to) => {
    const axis = v3Normalize(v3Sub(to, from), [0, 1, 0]);
    const ring = torus(radius, 0.008, 6, 40).rotateX(Math.PI / 2);
    const toAxis = new T.Quaternion(...quatFromRotationArc([0, 1, 0], axis));
    const parts = [];
    for (let i = 0; i < count; i++) {
      const pnt = v3Lerp(from, to, (i + 0.5) / count);
      const g = ring.clone();
      g.applyQuaternion(toAxis);
      g.translate(pnt[0], pnt[1], pnt[2]);
      parts.push(g);
    }
    return merge(parts);
  };
  const conduit = (path, radius) => {
    const hose = tube(path, radius, 14);
    const rings = [];
    let along = 0;
    for (let wi = 0; wi < path.length - 1; wi++) {
      const a = path[wi], b = path[wi + 1];
      const len = v3Dist(a, b);
      const dir = v3Normalize(v3Sub(b, a), [0, 1, 0]);
      let s = Math.max(0, 0.035 - along);
      while (s < len) {
        const pnt = v3Add(a, v3Scale(dir, s));
        const g = torus(radius * 1.02, radius * 0.18, 6, 18).rotateX(Math.PI / 2);
        quatApply(g, quatFromRotationArc([0, 1, 0], dir));
        g.translate(pnt[0], pnt[1], pnt[2]);
        rings.push(g);
        s += 0.035;
      }
      along = s - len;
    }
    return [hose, merge(rings)];
  };
  const warning = (parent, at, normal, size) => {
    const tri = regularPolygon(size, 3);
    const toNormal = new T.Quaternion(...quatFromRotationArc([0, 0, 1], normal));
    const place = (g, out) => {
      g.applyQuaternion(toNormal);
      g.translate(at[0] + normal[0] * out, at[1] + normal[1] * out, at[2] + normal[2] * out);
      return g;
    };
    addMesh(parent, place(extrude({outer: tri, holes: []}, 0.003, 0, 3), 0.0), p.dark);
    const inner = regularPolygon(size * 0.78, 3);
    const innerGeo = extrude({outer: inner, holes: []}, 0.003, 0, 3).translate(0, -size * 0.04, 0);
    addMesh(parent, place(innerGeo, 0.002), p.yellow);
    const mark = merge([
      roundedBox(size * 0.12, size * 0.42, 0.003, size * 0.03, 1).translate(0, size * 0.02, 0),
      cylinder(size * 0.07, size * 0.07, 0.003, 12).rotateX(Math.PI / 2).translate(0, -size * 0.32, 0),
    ]);
    addMesh(parent, place(mark, 0.004), p.dark);
  };
  const lettering = (parent, material, textStr, size, at, rotation) => {
    const g = text(textStr, size, 0.006, 0.0012);
    if (!g || !g.getAttribute('position') || g.getAttribute('position').count === 0) return;
    const c = kit.boundsCenter(g);
    g.translate(-c[0], -c[1], 0);
    if (rotation) quatApply(g, rotation);
    g.translate(at[0], at[1], at[2]);
    addMesh(parent, g, material);
  };
  const motor = (parent, at, axis, radius, length) => {
    const toAxis = new T.Quaternion(...quatFromRotationArc([0, 1, 0], axis));
    const center = v3Add(at, v3Scale(axis, length * 0.5));
    addMesh(parent, cylinder(radius, radius, length, 48).applyQuaternion(toAxis).translate(center[0], center[1], center[2]), p.white);
    const from = v3Add(at, v3Scale(axis, length * 0.15));
    const to = v3Add(at, v3Scale(axis, length * 0.75));
    addMesh(parent, fins(7, radius + 0.004, from, to), p.graphite);
    const capAt = v3Add(at, v3Scale(axis, length + 0.015));
    addMesh(parent, cylinder(radius * 0.92, radius * 0.92, 0.03, 48).applyQuaternion(toAxis).translate(capAt[0], capAt[1], capAt[2]), p.graphite);
    addMesh(parent, boltCircle(6, radius * 0.7, 0.008, v3Add(at, v3Scale(axis, length + 0.03)), axis), p.chrome);
    const side = Math.abs(axis[1]) > 0.5 ? [0, 0, 1] : [0, 1, 0];
    const plugAt = v3Add(v3Add(at, v3Scale(axis, length * 0.85)), v3Scale(side, radius));
    addMesh(parent, roundedBox(0.05, 0.05, 0.05, 0.012, 2).translate(plugAt[0], plugAt[1], plugAt[2]), p.dark);
    const nut = v3Add(v3Add(at, v3Scale(axis, length * 0.85)), v3Scale(side, radius + 0.035));
    addMesh(parent, rod(0.016, 0.03, nut, side, 6), p.chrome);
  };

  const root = new T.Group();
  const base = new T.Group();
  root.add(base);

  addMesh(base, roundedBox(1.0, 0.05, 1.0, 0.02, 3).translate(0, 0.025, 0), p.graphite);
  const anchors = merge(
    [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, z]) =>
      boltCircle(1, 0, 0.026, [x * 0.43, 0.05, z * 0.43], [0, 1, 0]),
    ),
  );
  addMesh(base, anchors, p.chrome);
  const column = [[0, 0.05], [0.36, 0.05], [0.36, 0.09], [0.31, 0.13], [0.3, 0.37], [0.335, 0.405], [0.335, 0.45], [0, 0.45]];
  addMesh(base, lathe(column, 96), p.white);
  const ribs = merge(Array.from({length: 28}, (_, i) => {
    const a = (i / 28) * TAU;
    return roundedBox(0.014, 0.2, 0.045, 0.005, 1).translate(0, 0.25, 0.3).rotateY(a);
  }));
  addMesh(base, ribs, p.graphite);
  const ringMat = std(0x111111, 0.5, {emissive: 0xff4a00, emissiveIntensity: 0});
  const ringMesh = addMesh(base, torus(0.336, 0.008, 8, 128).rotateX(Math.PI / 2).translate(0, 0.385, 0), ringMat);
  const ringLight = new T.PointLight(0xff4a00, 0, 1.6, 2);
  ringLight.position.set(0, 0.385, 0);
  base.add(ringLight);
  addMesh(base, roundedBox(0.18, 0.14, 0.1, 0.02, 2).translate(0, 0.2, -0.32), p.dark);
  const chainPath = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = t * Math.PI;
    chainPath.push([-0.9 * t, 0.06 + 0.16 * Math.sin(a) * (1 - t * 0.5), -0.45 - 0.55 * t]);
  }
  const links = [];
  for (let i = 0; i < chainPath.length - 1; i += 2) {
    const a = chainPath[i], b = chainPath[i + 1];
    const dir = v3Normalize(v3Sub(b, a), [1, 0, 0]);
    const mid = v3Scale(v3Add(a, b), 0.5);
    const g = roundedBox(0.09, 0.05, 0.06, 0.01, 1);
    quatApply(g, quatFromRotationArc([0, 0, 1], dir));
    g.translate(mid[0], mid[1], mid[2]);
    links.push(g);
  }
  addMesh(base, merge(links), p.dark);
  addMesh(base, roundedBox(0.32, 0.16, 0.24, 0.03, 2).translate(-0.98, 0.08, -1.02), p.graphite);
  addMesh(base, roundedBox(0.2, 0.004, 0.12, 0.002, 1).translate(-0.98, 0.162, -1.02), p.yellow);

  // J1
  const j1 = new T.Group();
  base.add(j1);
  addMesh(j1, cylinder(0.34, 0.345, 0.07, 96).translate(0, 0.035, 0), p.graphite);
  addMesh(j1, boltCircle(16, 0.3, 0.011, [0, 0.07, 0], [0, 1, 0]), p.chrome);
  const cheek = hull([[[A1, J2_UP], 0.235], [[-0.08, 0.13], 0.22], [[0.18, 0.1], 0.2]]);
  const inner = hull([[[A1, J2_UP], 0.17], [[-0.04, 0.16], 0.15]]);
  for (const x of [-0.25, 0.25]) {
    addMesh(j1, sidePlate(cheek, 0.09, 0.025, x), p.white);
    addMesh(j1, sidePlate(inner, 0.02, 0.006, x * 1.24), p.graphite);
  }
  addMesh(j1, roundedBox(0.42, 0.18, 0.44, 0.05, 3).translate(0, 0.13, 0.02), p.white);
  const vents = merge(Array.from({length: 6}, (_, i) => roundedBox(0.22, 0.012, 0.01, 0.004, 1).translate(0, 0.08 + i * 0.022, 0.245)));
  addMesh(j1, vents, p.dark);
  motor(j1, [0, 0.1, -0.33], [0, 1, 0], 0.1, 0.3);
  motor(j1, [-0.33, J2_UP, A1], [-1, 0, 0], 0.125, 0.22);
  addMesh(j1, axle(0.2, 0.42, 0, J2_UP, A1), p.graphite);
  for (const x of [-0.302, 0.302]) {
    addMesh(j1, axle(0.12, 0.02, x, J2_UP, A1), p.chrome);
    addMesh(j1, boltCircle(10, 0.155, 0.01, [x * 1.03, J2_UP, A1], [Math.sign(x), 0, 0]), p.chrome);
  }
  warning(j1, [0.30, 0.17, -0.02], [1, 0, 0], 0.045);
  lettering(j1, p.dark, '07', 0.11, [-0.30, 0.18, -0.03], quatFromRotY(-Math.PI / 2));

  // J2
  const j2 = new T.Group();
  j1.add(j2);
  const beam = hull([[[0, 0], 0.19], [[0, L2], 0.15]]);
  addMesh(j2, sidePlate(beam, 0.3, 0.035, 0), p.white);
  const panel = hull([[[0, 0.25], 0.1], [[0, L2 - 0.25], 0.08]]);
  for (const x of [-0.155, 0.155]) {
    addMesh(j2, sidePlate(panel, 0.016, 0.005, x), p.graphite);
    const side = x > 0 ? Math.PI / 2 : -Math.PI / 2;
    const rot = quatMul(quatFromRotY(side), quatFromRotZ(Math.PI / 2));
    lettering(j2, p.chrome, 'FFRAMES', 0.06, [x * 1.06, L2 * 0.52, 0], rot);
  }
  const orangeMat = std(0x111111, 0.5, {emissive: 0xff4a00, emissiveIntensity: 1.6});
  addMesh(j2, roundedBox(0.004, L2 * 0.5, 0.012, 0.002, 1).translate(0.165, L2 * 0.5, 0.11), orangeMat);
  const cable = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    cable.push([0.09, 0.08 + t * (L2 - 0.16), -0.2 - 0.05 * Math.sin(t * Math.PI)]);
  }
  const [hose, hoseRings] = conduit(cable, 0.024);
  addMesh(j2, hose, p.rubber);
  addMesh(j2, hoseRings, p.rubber);
  const cable2 = cable.map((c) => [c[0] - 0.07, c[1], c[2] + 0.005]);
  addMesh(j2, tube(cable2, 0.014, 12), p.dark);
  const clamps = merge([1, 2, 3].map((i) =>
    roundedBox(0.16, 0.03, 0.07, 0.01, 2).translate(0.055, 0.08 + i * 0.25, -0.2 - 0.05 * Math.sin(((i * 0.25) / 0.9) * Math.PI)),
  ));
  addMesh(j2, clamps, p.chrome);
  for (const y of [0.35, 0.75]) addMesh(j2, torus(0.022, 0.006, 8, 20).translate(0, y, 0.17), p.chrome);
  addMesh(j2, axle(0.16, 0.36, 0, L2, 0), p.graphite);
  for (const x of [-0.19, 0.19]) {
    addMesh(j2, axle(0.09, 0.02, x, L2, 0), p.chrome);
    addMesh(j2, boltCircle(8, 0.12, 0.009, [x * 1.06, L2, 0], [Math.sign(x), 0, 0]), p.chrome);
  }
  motor(j2, [0.18, L2, 0], [1, 0, 0], 0.1, 0.16);

  // J3
  const j3 = new T.Group();
  j2.add(j3);
  addMesh(j3, roundedBox(0.3, 0.3, 0.34, 0.07, 4).translate(0, A3, -0.18), p.white);
  const grille = merge(Array.from({length: 5}, (_, i) => roundedBox(0.012, 0.16, 0.01, 0.004, 1).translate(0.152, A3, -0.26 + i * 0.03)));
  addMesh(j3, grille.clone(), p.dark);
  addMesh(j3, kit.mirrorX(grille), p.dark);
  for (const [x, y] of [[-0.07, 0.07], [0.07, 0.07], [0, -0.07]]) {
    motor(j3, [x, A3 + y, -0.35], [0, 0, -1], 0.05, 0.12);
  }
  addMesh(j3, cylinder(0.105, 0.13, 0.5, 64).rotateX(Math.PI / 2).translate(0, A3, 0.27), p.white);
  addMesh(j3, torus(0.11, 0.012, 10, 64).translate(0, A3, 0.535), p.graphite);
  const leds = merge([0, 1, 2].map((i) => sphere(0.007, 12, 6).translate(0, A3 + 0.12, 0.2 + i * 0.03)));
  addMesh(j3, leds, std(0x111111, 0.5, {emissive: 0x7dffb0, emissiveIntensity: 3.0}));
  warning(j3, [0.118, A3 + 0.02, 0.35], [1, 0, 0], 0.035);

  // J4
  const j4 = new T.Group();
  j3.add(j4);
  addMesh(j4, torus(0.1, 0.01, 10, 64).translate(0, 0, -0.06), p.graphite);
  addMesh(j4, cylinder(0.095, 0.1, 0.24, 64).rotateX(Math.PI / 2).translate(0, 0, 0.06), p.white);
  addMesh(j4, torus(0.092, 0.008, 8, 64).rotateX(Math.PI / 2).translate(0, 0, 0.19), p.graphite);
  addMesh(j4, boltCircle(8, 0.075, 0.006, [0, 0, 0.18], [0, 0, 1]), p.chrome);
  const fork = hull([[[0.2, 0], 0.06], [[L3 - J4_AT, 0], 0.075]]);
  for (const x of [-0.085, 0.085]) addMesh(j4, sidePlate(fork, 0.03, 0.008, x), p.graphite);

  // J5
  const j5 = new T.Group();
  j4.add(j5);
  addMesh(j5, axle(0.065, 0.14, 0, 0, 0), p.white);
  for (const x of [-0.104, 0.104]) {
    addMesh(j5, axle(0.045, 0.012, x, 0, 0), p.chrome);
    addMesh(j5, boltCircle(5, 0.032, 0.005, [x * 1.08, 0, 0], [Math.sign(x), 0, 0]), p.dark);
  }
  addMesh(j5, cylinder(0.055, 0.06, 0.13, 48).rotateX(Math.PI / 2).translate(0, 0, 0.08), p.white);

  // J6
  const j6 = new T.Group();
  j5.add(j6);
  addMesh(j6, cylinder(0.068, 0.068, 0.022, 48).rotateX(Math.PI / 2).translate(0, 0, 0.011), p.chrome);
  addMesh(j6, boltCircle(6, 0.05, 0.007, [0, 0, 0.022], [0, 0, 1]), p.dark);
  addMesh(j6, cylinder(0.058, 0.058, 0.03, 48).rotateX(Math.PI / 2).translate(0, 0, 0.04), p.graphite);
  addMesh(j6, torus(0.058, 0.004, 6, 48).rotateX(Math.PI / 2).translate(0, 0, 0.056), p.chrome);
  addMesh(j6, roundedBox(0.26, 0.085, 0.08, 0.02, 3).translate(0, 0, 0.104), p.graphite);
  for (const y of [0.035, -0.035]) addMesh(j6, roundedBox(0.24, 0.016, 0.014, 0.005, 1).translate(0, y, 0.15), p.chrome);
  const screws = merge([-0.1, -0.05, 0.05, 0.1].map((x) => rod(0.006, 0.006, [x, -0.044, 0.104], [0, -1, 0], 6)));
  addMesh(j6, screws, p.chrome);
  for (const x of [-0.07, 0.07]) {
    addMesh(j6, rod(0.011, 0.03, [x, -0.05, 0.08], [0, -1, 0], 12), p.chrome);
    const hoseGeo = tube([[x, -0.06, 0.08], [x * 0.8, -0.1, 0.03], [x * 0.4, -0.1, -0.05], [0, -0.08, -0.12]], 0.007, 8);
    addMesh(j6, hoseGeo, p.rubber);
  }
  const statusMat = std(0x111111, 0.5, {emissive: 0xff4a00, emissiveIntensity: 0});
  const statusMesh = addMesh(j6, sphere(0.008, 16, 8).translate(0.11, -0.043, 0.09), statusMat);
  addMesh(j6, roundedBox(0.11, 0.06, 0.09, 0.018, 3).translate(EYE[0], EYE[1] - 0.002, EYE[2] - 0.04), p.white);
  addMesh(j6, cylinder(0.026, 0.03, 0.03, 40).rotateX(Math.PI / 2).translate(EYE[0], EYE[1], EYE[2] + 0.015), p.graphite);
  addMesh(j6, torus(0.024, 0.004, 8, 40).translate(EYE[0], EYE[1], EYE[2] + 0.03), p.chrome);
  const glassGeo = new T.SphereGeometry(0.021, 32, 12, 0, TAU, 0, 60 * DEG);
  glassGeo.rotateX(Math.PI / 2);
  glassGeo.translate(EYE[0], EYE[1], EYE[2] + 0.02);
  addMesh(j6, glassGeo, p.glass);
  const irisMat = std(0x111111, 0.5, {emissive: 0xffb070, emissiveIntensity: 0});
  const iris = addMesh(j6, new T.CircleGeometry(0.008, 24), irisMat);
  iris.position.set(EYE[0], EYE[1], EYE[2] + 0.0325);
  const lid = addMesh(j6, roundedBox(0.056, 0.03, 0.006, 0.003, 1), p.graphite);
  lid.position.set(EYE[0], EYE[1] + 0.03, EYE[2] + 0.036);

  const lens = [EYE[0], EYE[1], EYE[2] + 0.034];
  const eyeLight = new T.SpotLight(0xffd6a8, 0, 0, 17 * DEG, 0.55, 2);
  eyeLight.position.set(lens[0], lens[1], lens[2]);
  eyeLight.target.position.set(lens[0], lens[1], lens[2] + 1);
  eyeLight.castShadow = false;
  j6.add(eyeLight);
  j6.add(eyeLight.target);

  // Beam: 16 nested cones (effects.rs beam)
  const CONES = 16, BEAM_RINGS = 16, BEAM_LENGTH = 2.6, BEAM_RADIUS = 0.8;
  const beamParts = [];
  for (let k = 0; k < CONES; k++) {
    const scale = 1 - k / CONES;
    const profile = [];
    for (let i = BEAM_RINGS; i >= 0; i--) {
      const along = i / BEAM_RINGS;
      profile.push([(0.004 + BEAM_RADIUS * along) * scale, -BEAM_LENGTH * along]);
    }
    beamParts.push(lathe(profile, 32).rotateX(-Math.PI / 2));
  }
  const beamGeo = merge(beamParts);
  {
    const bp = beamGeo.getAttribute('position');
    const colors = new Float32Array(bp.count * 3);
    for (let i = 0; i < bp.count; i++) {
      const along = clamp(bp.getZ(i) / BEAM_LENGTH, 0, 1);
      const fade = Math.pow(1 - along, 1.6) * smoothstep(0, 0.06, along) / CONES;
      colors[i * 3] = fade; colors[i * 3 + 1] = fade; colors[i * 3 + 2] = fade;
    }
    beamGeo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  }
  const beamMat = new T.MeshBasicMaterial({
    color: 0x000000, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false,
  });
  const beamMesh = new T.Mesh(beamGeo, beamMat);
  beamMesh.position.set(lens[0], lens[1], lens[2]);
  beamMesh.castShadow = false;
  beamMesh.receiveShadow = false;
  beamMesh.visible = false;
  j6.add(beamMesh);

  const fingers = [];
  for (const x of [-1, 1]) {
    const fg = new T.Group();
    j6.add(fg);
    addMesh(fg, roundedBox(0.03, 0.06, 0.07, 0.008, 2).translate(x * 0.015, 0, 0.155), p.graphite);
    addMesh(fg, roundedBox(0.024, 0.055, 0.12, 0.007, 2).translate(x * 0.012, 0, 0.215), p.white);
    addMesh(fg, roundedBox(0.008, 0.05, 0.06, 0.003, 1).translate(-x * 0.003, 0, 0.245), p.rubber);
    const bolts = merge([0.14, 0.17].map((z) => rod(0.005, 0.004, [x * 0.031, 0, z], [x, 0, 0], 6)));
    addMesh(fg, bolts, p.chrome);
    fingers.push(fg);
  }

  const springBody = new T.Group();
  root.add(springBody);
  addMesh(springBody, cylinder(0.045, 0.045, 0.42, 32).translate(0, 0.21, 0), p.graphite);
  addMesh(springBody, torus(0.046, 0.005, 6, 32).translate(0, 0.4, 0), p.chrome);
  addMesh(springBody, sphere(0.05, 24, 12), p.chrome);
  const springRod = new T.Group();
  root.add(springRod);
  addMesh(springRod, cylinder(0.018, 0.018, 0.45, 16).translate(0, 0.225, 0), p.chrome);
  addMesh(springRod, sphere(0.035, 24, 12), p.chrome);

  const eyeLightLinear = hexLinear(0xffd6a8);
  const apply = (q, gap, face) => {
    const setJoint = (grp, pos, rotQ) => {
      grp.position.set(pos[0], pos[1], pos[2]);
      grp.quaternion.set(rotQ[0], rotQ[1], rotQ[2], rotQ[3]);
    };
    setJoint(j1, [0, BASE_H, 0], quatFromRotY(q[0]));
    setJoint(j2, [0, J2_UP, A1], quatFromRotX(q[1]));
    setJoint(j3, [0, L2, 0], quatFromRotX(q[2]));
    setJoint(j4, [0, A3, J4_AT], quatFromRotZ(q[3]));
    setJoint(j5, [0, 0, L3 - J4_AT], quatFromRotX(q[4]));
    setJoint(j6, [0, 0, J6_OFFSET], quatFromRotZ(q[5]));
    const g = clamp(gap, 0, OPEN);
    fingers[0].position.set(-g, 0, 0);
    fingers[1].position.set(g, 0, 0);

    const worlds = jointWorlds(q);
    const a = mat4TransformPoint(worlds[0], [0, 0.16, -0.27]);
    const b = mat4TransformPoint(worlds[1], [0, 0.42, -0.19]);
    const dir = v3Normalize(v3Sub(b, a), [0, 1, 0]);
    springBody.position.set(a[0], a[1], a[2]);
    const qBody = quatFromRotationArc([0, 1, 0], dir);
    springBody.quaternion.set(qBody[0], qBody[1], qBody[2], qBody[3]);
    springRod.position.set(b[0], b[1], b[2]);
    const qRod = quatFromRotationArc([0, 1, 0], [-dir[0], -dir[1], -dir[2]]);
    springRod.quaternion.set(qRod[0], qRod[1], qRod[2], qRod[3]);

    ringMat.emissiveIntensity = face.ring;
    statusMat.emissiveIntensity = face.status;
    irisMat.emissiveIntensity = face.eye;
    const lidVal = clamp(face.lid, 0, 1);
    iris.scale.set(1, Math.max(lidVal, 0.05), 1);
    lid.position.set(EYE[0], EYE[1] + 0.012 + 0.018 * lidVal, EYE[2] + 0.036);
    lid.scale.set(1, 1 - 0.7 * lidVal, 1);
    const eye = face.eye * lidVal;
    eyeLight.intensity = eye * 0.55;
    ringLight.intensity = face.ring * 0.08;
    const beamVal = eye * face.beam;
    beamMesh.visible = beamVal > 0;
    beamMat.color.setRGB(eyeLightLinear[0] * beamVal * 0.05, eyeLightLinear[1] * beamVal * 0.05, eyeLightLinear[2] * beamVal * 0.05);
  };

  return {root, apply};
}

// ---------------------------------------------------------------- particles (FFrames sprites, additive)
function makeSpriteSystem(T) {
  const capacity = 8000;
  const pos = new Float32Array(capacity * 3);
  const col = new Float32Array(capacity * 3);
  const size = new Float32Array(capacity);
  const alpha = new Float32Array(capacity);
  const geo = new T.BufferGeometry();
  const posAttr = new T.BufferAttribute(pos, 3);
  const colAttr = new T.BufferAttribute(col, 3);
  const sizeAttr = new T.BufferAttribute(size, 1);
  const alphaAttr = new T.BufferAttribute(alpha, 1);
  posAttr.setUsage(T.DynamicDrawUsage);
  colAttr.setUsage(T.DynamicDrawUsage);
  sizeAttr.setUsage(T.DynamicDrawUsage);
  alphaAttr.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aColor', colAttr);
  geo.setAttribute('aSize', sizeAttr);
  geo.setAttribute('aOpacity', alphaAttr);
  geo.setDrawRange(0, 0);
  const mat = new T.ShaderMaterial({
    uniforms: {uFocal: {value: 1000}},
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aOpacity;
      uniform float uFocal;
      varying vec3 vColor;
      varying float vDrawn;
      void main() {
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        if (clip.w <= 1e-6 || clip.z < -clip.w || clip.z > clip.w) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          vColor = vec3(0.0);
          vDrawn = 1.0;
          return;
        }
        gl_Position = clip;
        float radius = aSize * uFocal / clip.w;
        float drawn = max(radius, 0.6);
        float energy = (radius / drawn) * (radius / drawn);
        vColor = aColor * energy * aOpacity;
        vDrawn = drawn;
        gl_PointSize = drawn * 2.0;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vDrawn;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d = length(p) * vDrawn;
        float falloff = 1.0 - clamp((d - vDrawn * 0.3) / (vDrawn * 0.7 + 0.5), 0.0, 1.0);
        float a = falloff * falloff;
        if (a <= 0.0) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.castShadow = false;
  points.receiveShadow = false;
  const update = (list) => {
    const n = Math.min(list.length, capacity);
    for (let i = 0; i < n; i++) {
      const p = list[i];
      pos[i * 3] = p.p[0]; pos[i * 3 + 1] = p.p[1]; pos[i * 3 + 2] = p.p[2];
      col[i * 3] = p.color[0]; col[i * 3 + 1] = p.color[1]; col[i * 3 + 2] = p.color[2];
      size[i] = p.size;
      alpha[i] = p.opacity;
    }
    geo.setDrawRange(0, n);
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
  };
  return {points, mat, update};
}

function computeDust(t, q, beam, beamCos17, beamCos9) {
  if (beam <= 0) return [];
  const eye = eyePos(q);
  const f = flange(q);
  const axis = [f[8], f[9], f[10]];
  const colorLin = hexLinear(0xffd6a8);
  const out = [];
  for (let i = 0; i < 4000; i++) {
    const r = (k) => hash((i * 4 + k) >>> 0);
    const hx = -1.4 + 3.4 * r(0);
    const hy = 0.05 + 2.4 * r(1);
    const hz = -0.8 + 3.4 * r(2);
    const drift = [
      noise1d(i, t * 0.25),
      noise1d(i + 7919, t * 0.2),
      noise1d(i + 15485, t * 0.25),
    ];
    const p = [hx + drift[0] * 0.08, hy + drift[1] * 0.08 - 0.01 * t, hz + drift[2] * 0.08];
    const tox = p[0] - eye[0], toy = p[1] - eye[1], toz = p[2] - eye[2];
    const dist = Math.hypot(tox, toy, toz);
    const cone = smoothstep(beamCos17, beamCos9, (tox * axis[0] + toy * axis[1] + toz * axis[2]) / dist);
    const light = (beam * cone) / (1.0 + dist * dist);
    if (light > 0.01) {
      out.push({p, size: 0.006 + 0.004 * r(3), color: mulColor(colorLin, 3.0 * light), opacity: Math.min(1.0, light)});
    }
  }
  return out;
}

function computeSparks(t) {
  const letter = STORY.letters[STORY.dropped];
  const trail = 1.5 / FPS;
  const DOTS = 8;
  const out = [];
  let impactIdx = 0;
  const c0 = hexLinear(0xff5a10);
  const c1 = hexLinear(0xfff2c0);
  for (const fall of STORY.falls) {
    for (const [at, speed] of fall.impacts) {
      const seed = impactIdx++;
      if (speed <= 0.8) continue;
      const elapsed = t - at;
      if (elapsed < 0 || elapsed >= 1.0 + trail) continue;
      const world = letterWorldAt(letter, at);
      const hit = [world[12], 0.01, world[14]];
      const count = Math.floor(speed * 12.0);
      const speedParam = speed * 0.9;
      for (let i = 0; i < count; i++) {
        const id = (Math.imul(seed, 7919) + i) >>> 0;
        const dir = direction(id);
        const sp = speedParam * (0.35 + 0.65 * hash((id ^ 0x5bd1) >>> 0));
        const v = [dir[0] * sp, Math.abs(dir[1] * sp) * 0.8 + 0.3, dir[2] * sp];
        const life = 0.35 + 0.6 * hash((id ^ 0x2c1b) >>> 0);
        for (let k = 0; k < DOTS; k++) {
          const tail = k / DOTS;
          const age = elapsed - tail * trail;
          if (age < 0) continue;
          const x = age / life;
          if (x >= 1) continue;
          let py = hit[1] + v[1] * age - 4.9 * age * age;
          if (py < 0.005) py = 0.005 + (0.005 - py) * 0.25;
          const p = [hit[0] + v[0] * age, py, hit[2] + v[2] * age];
          const heat = 1 - x;
          const base = mixColor(c0, c1, heat * heat);
          const k2 = (2.0 + 10.0 * heat) * (1 - tail);
          out.push({
            p,
            size: 0.003 + 0.004 * heat,
            color: [base[0] * k2, base[1] * k2, base[2] * k2],
            opacity: heat * (1 - tail),
          });
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- HUD and marker math
export function markerAt(camera, t, width = WIDTH, height = HEIGHT) {
  const letter = STORY.letters[STORY.dropped];
  const p = letterPhaseAt(letter, t);
  let lost = false;
  if (p.kind === 'falling') lost = true;
  else if (p.kind === 'still') lost = !mat4Equal(p.m, letter.slot);
  const shown = smoothstep(beats.drop + 0.3, beats.drop + 0.5, t);
  if (!lost || shown <= 0) return null;
  const world = letterWorldAt(letter, t);
  const center = mat4TransformPoint(world, [
    (letter.bounds.min[0] + letter.bounds.max[0]) * 0.5,
    (letter.bounds.min[1] + letter.bounds.max[1]) * 0.5,
    0,
  ]);
  camera.updateMatrixWorld();
  const view = new THREE_NS.Vector4(center[0], center[1], center[2], 1).applyMatrix4(camera.matrixWorldInverse);
  if (view.z >= -1e-6) return null;
  const clip = new THREE_NS.Vector4(center[0], center[1], center[2], 1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
  const ndcX = clip.x / clip.w;
  const ndcY = clip.y / clip.w;
  const atX = (ndcX * 0.5 + 0.5) * width;
  const atY = (0.5 - ndcY * 0.5) * height;
  const depth = Math.abs(view.z);
  const size = (0.42 / (2 * depth * Math.tan(camera.fov * DEG * 0.5))) * height;
  const x0 = atX - size * 0.5, y0 = atY - size * 0.5;
  const x1 = x0 + size, y1 = y0 + size;
  const corner = Math.max(size * 0.22, 8);
  const slotCenter = mat4TransformPoint(letter.slot, [
    (letter.bounds.min[0] + letter.bounds.max[0]) * 0.5,
    (letter.bounds.min[1] + letter.bounds.max[1]) * 0.5,
    0,
  ]);
  const away = `${v3Dist(center, slotCenter).toFixed(2)} M FROM SLOT`;
  const name = WORD[STORY.dropped] || '?';
  const label = `PIECE ${String(STORY.dropped + 1).padStart(2, '0')}  "${name}"`;
  const path =
    `M${x0} ${y0 + corner} V${y0} H${x0 + corner} ` +
    `M${x1 - corner} ${y0} H${x1} V${y0 + corner} ` +
    `M${x1} ${y1 - corner} V${y1} H${x1 - corner} ` +
    `M${x0 + corner} ${y1} H${x0} V${y1 - corner}`;
  return {
    opacity: shown,
    at: {x: atX, y: atY, z: depth},
    x: atX, y: atY, size, corner, x0, y0, x1, y1, path,
    label, away, labelX: x1 + 12, labelY: y0 + 14, awayX: x1 + 12, awayY: y0 + 34,
  };
}

export function hudAt(t, camera, width = WIDTH, height = HEIGHT) {
  const placed = placedCount(t);
  const b = beats;
  const uiOpacity = smoothstep(b.lights, b.lights + 0.4, t) * (1 - smoothstep(b.end - 0.6, b.end, t));
  const shown = STORY.log.filter((l) => l.t <= t);
  const tail = shown.slice(Math.max(0, shown.length - 5));
  const logLines = tail.map((line, i) => {
    const chars = Math.min(Math.floor((t - line.t) * 45), line.text.length);
    const text = line.text.slice(0, chars);
    const y = 1000 - (tail.length - 1 - i) * 24;
    const fade = 0.35 + (0.65 * (i + 1)) / tail.length;
    const color = line.alert ? ORANGE : INK;
    const cursor = i === tail.length - 1 && ((t * 2.5) % 1) < 0.5 ? '_' : '';
    return {y, fade, color, content: `> ${text}${cursor}`};
  });
  const captionOpacity = smoothstep(b.tada + 0.3, b.tada + 0.8, t);
  const blackOpacity = Math.max(1 - smoothstep(0, 0.4, t), smoothstep(durationSeconds - 0.5, durationSeconds, t));
  return {
    uiOpacity,
    captionOpacity,
    blackOpacity,
    placed,
    placedText: `${String(placed).padStart(2, '0')} / 0${STORY.letters.length}`,
    logLines,
    marker: markerAt(camera, t, width, height),
  };
}

// ---------------------------------------------------------------- createScene
const defaultLoadAsset = (name) => fetch(new URL(`../assets/${name}`, import.meta.url)).then((r) => r.arrayBuffer());

async function loadImageCanvas(loadAsset, name) {
  const buf = await loadAsset(name);
  const blob = new Blob([buf], {type: 'image/png'});
  let bmp;
  if (typeof createImageBitmap === 'function') bmp = await createImageBitmap(blob);
  else {
    bmp = await new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = reject;
      img.src = url;
    });
  }
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  canvas.getContext('2d').drawImage(bmp, 0, 0);
  return canvas;
}

export async function createScene(THREE, opts) {
  const T = THREE || THREE_NS;
  const {width, height, fps, loadAsset = defaultLoadAsset} = opts;

  // HUD fonts (IBM Plex Mono 400 and 600) for the SVG overlay.
  for (const [file, weight] of [['IBMPlexMono-Regular.ttf', '400'], ['IBMPlexMono-SemiBold.ttf', '600']]) {
    const buf = await loadAsset(file);
    const face = new FontFace('IBM Plex Mono', buf, {weight});
    await face.load();
    document.fonts.add(face);
  }

  const fontBuf = await loadAsset('Inter_18pt-ExtraBold.ttf');
  const font = parseTTF(fontBuf);
  const kit = makeGeometryKit(T, font);

  const canvasTex = async (name, srgb, repeatX, repeatY, wrap = true) => {
    const canvas = await loadImageCanvas(loadAsset, name);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    tex.wrapS = tex.wrapT = wrap ? T.RepeatWrapping : T.ClampToEdgeWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.anisotropy = 8;
    tex.flipY = false;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  };
  const textures = {
    floorColor: await canvasTex('floor-color.png', true, 1 / 2.4, 1 / 2.4),
    floorNormal: await canvasTex('floor-normal.png', false, 1 / 2.4, 1 / 2.4),
    floorAoRough: await canvasTex('floor-ao-rough.png', false, 1 / 2.4, 1 / 2.4),
    hazard: await canvasTex('hazard.png', true, 1 / 0.3, 1 / 0.3),
    grid: await canvasTex('grid.png', true, 4, 4),
    screen: await canvasTex('screen.png', true, 1, 1, false),
  };

  const envTex = makeLabEnvironment(T);
  const scene = new T.Scene();
  scene.environment = envTex;
  scene.background = new T.Color(0x000000);
  scene.fog = new T.FogExp2(0x000000, 0.045);

  const lab = buildLab(T, kit, textures, envTex, smoothstep, width, height);
  scene.add(lab.group);

  const arm = buildArm(T, kit, font);
  scene.add(arm.root);

  // The seven letter pieces.
  const lacquer = new T.MeshPhysicalMaterial({
    color: 0x111113, metalness: 0, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.05,
  });
  const glyphGeos = kit.textGlyphs(WORD, 0.68, DEPTH, 0.012);
  const letterMeshes = STORY.letters.map((letter, i) => {
    const mesh = new T.Mesh(glyphGeos[i].geometry, lacquer);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  });

  const dustSys = makeSpriteSystem(T);
  const sparkSys = makeSpriteSystem(T);
  scene.add(dustSys.points);
  scene.add(sparkSys.points);

  const camera = new T.PerspectiveCamera(32, width / height, 0.05, 500);
  const airDark = hexLinear(0x0c1220);
  const airLight = hexLinear(0xbfc3c7);
  const beamCos17 = Math.cos(17 * DEG);
  const beamCos9 = Math.cos(9 * DEG);

  const poseAt = (t) => {
    const level = lightsLevel(t);
    lab.key.intensity = 2.4 * level;
    lab.fill.intensity = 0.6 * level;
    lab.ambient.intensity = level + 0.25;
    lab.stripMat.emissiveIntensity = 2.2 * level;
    const envLevel = Math.max(level, 0.04);
    scene.environmentIntensity = 0.6 * envLevel;
    const air = mixColor(airDark, airLight, level);
    scene.background.setRGB(air[0], air[1], air[2]);
    scene.fog.color.setRGB(air[0], air[1], air[2]);

    const state = sampleTrack(STORY.keys, t);
    const wake = STORY.beats.wake;
    const booting = smoothstep(wake, wake + 0.5, t);
    const inFlicker = t >= wake + 0.5 && t < wake + 0.8;
    const flicker = inFlicker && hash(Math.floor((t - wake) * 40) + 5) > 0.5 ? 0.3 : 1;
    const face = {
      ring: 0.8 + booting * (2.2 + 0.8 * Math.max(0, Math.sin(t * 2.0))) + 3.0 * smoothstep(STORY.beats.tada, STORY.beats.tada + 0.3, t),
      status: carryingAt(t) ? 7.0 : 0.5 * booting,
      eye: 7.0 * smoothstep(wake + 0.5, wake + 0.8, t) * flicker,
      lid: lidAt(t),
      beam: clamp(1.0 - level, 0, 1),
    };
    arm.apply(state.q, state.gap, face);

    for (let i = 0; i < STORY.letters.length; i++) {
      const w = letterWorldAt(STORY.letters[i], t);
      const d = mat4Decompose(w);
      const mesh = letterMeshes[i];
      mesh.position.set(d.pos[0], d.pos[1], d.pos[2]);
      mesh.quaternion.set(d.rot[0], d.rot[1], d.rot[2], d.rot[3]);
    }

    const beamStrength = face.beam * (face.eye / 7.0) * face.lid;
    dustSys.update(computeDust(t, state.q, beamStrength, beamCos17, beamCos9));
    sparkSys.update(computeSparks(t));

    const cam = cameraAt(t);
    camera.position.set(cam.position[0], cam.position[1], cam.position[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(cam.target[0], cam.target[1], cam.target[2]);
    camera.fov = cam.fov;
    camera.aspect = width / height;
    camera.near = 0.05;
    camera.far = 500;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const focal = height / (2 * Math.tan(cam.fov * DEG * 0.5));
    dustSys.mat.uniforms.uFocal.value = focal;
    sparkSys.mat.uniforms.uFocal.value = focal;
    hints.depthOfField.focus = cam.focus;
    hints.depthOfField.blur = cam.blur;
    if (hints.motionBlur) {
      hints.motionBlur.time = t;
      hints.motionBlur.active = t >= SHOW_OFF_T && t < REACTION_T;
    }
    return {t, level, face, q: state.q, gap: state.gap};
  };

  const hints = {
    toneMapping: 'Neutral',
    exposure: 0.92,
    bloom: {intensity: 0.4, radius: 0.45, threshold: 1.2},
    depthOfField: {focus: 5.0, blur: 5.0},
    shadowMapSize: 3072,
    msaaSamples: 4,
    transparentBackground: false,
    background: '#000000',
  };
  hints.motionBlur = {
    samples: 3,
    shutter: 0.5,
    fps,
    active: false,
    time: 0,
    pose: (time) => poseAt(time),
  };
  hints.planarReflection = {
    uniforms: lab.planarUniforms,
    hide: [lab.floorMesh, dustSys.points, sparkSys.points],
    strength: 0.85,
    planeY: 0,
    scale: 0.5,
  };
  poseAt(0);

  return {
    scene,
    camera,
    poseAt,
    hints,
    markerAt: (t, w = width, h = height) => markerAt(camera, t, w, h),
    hudAt: (t) => hudAt(t, camera, width, height),
    dispose() {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          for (const key of ['map', 'emissiveMap', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap']) {
            if (o.material[key]) o.material[key].dispose();
          }
          o.material.dispose();
        }
      });
      envTex.dispose();
    },
  };
}
