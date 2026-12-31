export type Vec2 = [number, number];
export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];
export type Mat4 = number[];

export const RAD2DEG = 180 / Math.PI;
export const DEG2RAD = Math.PI / 180;
export const TAU = Math.PI * 2;
export const HALF_PI = Math.PI * 0.5;

export const BASE_H = 0.45;
export const J2_UP = 0.42;
export const A1 = 0.16;
export const L2 = 1.05;
export const A3 = 0.12;
export const L3 = 1.0;
export const J4_AT = 0.62;
export const J6_OFFSET = 0.15;
export const GRIP = 0.24;
export const TIP = J6_OFFSET + GRIP;
export const OPEN = 0.12;
export const EYE: Vec3 = [0, 0.068, 0.1];

export type Joints = [number, number, number, number, number, number];

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function linearToSrgb(value: number): number {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - 0.055;
}

export function srgbToLinear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function progress(t: number, start: number, end: number): number {
  return clamp((t - start) / (end - start), 0, 1);
}

export function hash(n: number): number {
  let x = (Math.imul(n >>> 0, 0x9e3779b9) ^ 0x85ebca6b) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x = (x ^ (x >>> 15)) >>> 0;
  x = Math.imul(x, 0x846ca68b) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return (x >>> 8) / 16777216;
}

export function noise1d(seed: number, x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const cell = ((i | 0) + Math.imul(seed >>> 0, 1013)) >>> 0;
  const g0 = hash(cell) * 2 - 1;
  const g1 = hash((cell + 1) >>> 0) * 2 - 1;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  const a = g0 * f;
  const b = g1 * (f - 1);
  return 2 * (a + (b - a) * u);
}

export function direction(seed: number): Vec3 {
  const u = hash((Math.imul(seed >>> 0, 2) + 1) >>> 0) * 2 - 1;
  const phi = hash((Math.imul(seed >>> 0, 2) + 2) >>> 0) * TAU;
  const r = Math.sqrt(Math.max(0, 1 - u * u));
  return [r * Math.cos(phi), u, r * Math.sin(phi)];
}

export function v3Add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function v3Sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function v3Scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function v3Lerp(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function v3Dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function v3Cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function v3Len(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

export function v3Dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function v3Norm(a: Vec3, fallback: Vec3 = [0, 1, 0]): Vec3 {
  const len = Math.hypot(a[0], a[1], a[2]);
  return len > 1e-8 ? [a[0] / len, a[1] / len, a[2] / len] : fallback;
}

export function quatNorm(q: Quat): Quat {
  const len = Math.hypot(q[0], q[1], q[2], q[3]);
  return len > 1e-12 ? [q[0] / len, q[1] / len, q[2] / len, q[3] / len] : [0, 0, 0, 1];
}

export function quatMul(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export function quatInv(q: Quat): Quat {
  return [-q[0], -q[1], -q[2], q[3]];
}

export function quatRotateVec3(q: Quat, v: Vec3): Vec3 {
  const [qx, qy, qz, qw] = q;
  const tx = 2 * (qy * v[2] - qz * v[1]);
  const ty = 2 * (qz * v[0] - qx * v[2]);
  const tz = 2 * (qx * v[1] - qy * v[0]);
  return [
    v[0] + qw * tx + (qy * tz - qz * ty),
    v[1] + qw * ty + (qz * tx - qx * tz),
    v[2] + qw * tz + (qx * ty - qy * tx),
  ];
}

export function quatFromAxisAngle(axis: Vec3, angle: number): Quat {
  const half = angle * 0.5;
  const s = Math.sin(half);
  const a = v3Norm(axis, [0, 1, 0]);
  return [a[0] * s, a[1] * s, a[2] * s, Math.cos(half)];
}

export function quatFromRotX(a: number): Quat {
  return [Math.sin(a * 0.5), 0, 0, Math.cos(a * 0.5)];
}

export function quatFromRotY(a: number): Quat {
  return [0, Math.sin(a * 0.5), 0, Math.cos(a * 0.5)];
}

export function quatFromRotZ(a: number): Quat {
  return [0, 0, Math.sin(a * 0.5), Math.cos(a * 0.5)];
}

export function quatFromScaledAxis(v: Vec3): Quat {
  const angle = Math.hypot(v[0], v[1], v[2]);
  if (angle < 1e-8) return [0, 0, 0, 1];
  return quatFromAxisAngle([v[0] / angle, v[1] / angle, v[2] / angle], angle);
}

export function quatToScaledAxis(q: Quat): Vec3 {
  const n = quatNorm(q);
  const w = n[3] < 0 ? -n[3] : n[3];
  const s = n[3] < 0 ? -1 : 1;
  const x = n[0] * s;
  const y = n[1] * s;
  const z = n[2] * s;
  const sinHalf = Math.hypot(x, y, z);
  if (sinHalf < 1e-8) return [0, 0, 0];
  const angle = 2 * Math.atan2(sinHalf, w);
  return [(x / sinHalf) * angle, (y / sinHalf) * angle, (z / sinHalf) * angle];
}

export function quatFromRotationArc(from: Vec3, to: Vec3): Quat {
  const a = v3Norm(from, [0, 1, 0]);
  const b = v3Norm(to, [0, 1, 0]);
  const d = v3Dot(a, b);
  if (d > 0.999999) return [0, 0, 0, 1];
  if (d < -0.999999) {
    const ortho = Math.abs(a[0]) < 0.9 ? v3Cross([1, 0, 0], a) : v3Cross([0, 1, 0], a);
    return quatFromAxisAngle(ortho, Math.PI);
  }
  const c = v3Cross(a, b);
  return quatNorm([c[0], c[1], c[2], 1 + d]);
}

export function quatFromMat3Cols(c0: Vec3, c1: Vec3, c2: Vec3): Quat {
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
}

export function quatSlerp(a: Quat, b: Quat, t: number): Quat {
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  let cosHalf = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (cosHalf < 0) {
    cosHalf = -cosHalf;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  if (cosHalf > 0.9995) {
    return quatNorm([
      a[0] + (bx - a[0]) * t,
      a[1] + (by - a[1]) * t,
      a[2] + (bz - a[2]) * t,
      a[3] + (bw - a[3]) * t,
    ]);
  }
  const half = Math.acos(clamp(cosHalf, -1, 1));
  const sinHalf = Math.sin(half);
  const ra = Math.sin((1 - t) * half) / sinHalf;
  const rb = Math.sin(t * half) / sinHalf;
  return [a[0] * ra + bx * rb, a[1] * ra + by * rb, a[2] * ra + bz * rb, a[3] * ra + bw * rb];
}

export function mat4Identity(): Mat4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

export function mat4FromTranslation(p: Vec3): Mat4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1];
}

export function mat4FromQuatTranslation(q: Quat, p: Vec3, s: Vec3 = [1, 1, 1]): Mat4 {
  const [x, y, z, w] = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0],
    (xy + wz) * s[0],
    (xz - wy) * s[0],
    0,
    (xy - wz) * s[1],
    (1 - (xx + zz)) * s[1],
    (yz + wx) * s[1],
    0,
    (xz + wy) * s[2],
    (yz - wx) * s[2],
    (1 - (xx + yy)) * s[2],
    0,
    p[0],
    p[1],
    p[2],
    1,
  ];
}

export function mat4Mul(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

export function mat4InvRigid(m: Mat4): Mat4 {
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
}

export function mat4TransformPoint(m: Mat4, p: Vec3): Vec3 {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

export function mat4Decompose(m: Mat4): { pos: Vec3; rot: Quat } {
  return {
    pos: [m[12], m[13], m[14]],
    rot: quatFromMat3Cols([m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]),
  };
}

export function mat4ToEulerYXZ(m: Mat4): Vec3 {
  const sx = clamp(-m[9], -1, 1);
  const rx = Math.asin(sx);
  if (Math.abs(sx) < 0.999999) {
    const ry = Math.atan2(m[8], m[10]);
    const rz = Math.atan2(m[1], m[5]);
    return [rx * RAD2DEG, ry * RAD2DEG, rz * RAD2DEG];
  }
  const ry = Math.atan2(-m[2], m[0]);
  return [rx * RAD2DEG, ry * RAD2DEG, 0];
}

export function quatToEulerYXZ(q: Quat): Vec3 {
  return mat4ToEulerYXZ(mat4FromQuatTranslation(q, [0, 0, 0]));
}

export function jointsLerp(a: Joints, b: Joints, t: number): Joints {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
    a[3] + (b[3] - a[3]) * t,
    a[4] + (b[4] - a[4]) * t,
    a[5] + (b[5] - a[5]) * t,
  ];
}

export function jointsAdd(a: Joints, b: Joints): Joints {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3], a[4] + b[4], a[5] + b[5]];
}

export function chain(q: Joints): Mat4[] {
  return [
    mat4FromQuatTranslation(quatFromRotY(q[0]), [0, BASE_H, 0]),
    mat4FromQuatTranslation(quatFromRotX(q[1]), [0, J2_UP, A1]),
    mat4FromQuatTranslation(quatFromRotX(q[2]), [0, L2, 0]),
    mat4FromQuatTranslation(quatFromRotZ(q[3]), [0, A3, J4_AT]),
    mat4FromQuatTranslation(quatFromRotX(q[4]), [0, 0, L3 - J4_AT]),
    mat4FromQuatTranslation(quatFromRotZ(q[5]), [0, 0, J6_OFFSET]),
  ];
}

export function jointWorlds(q: Joints): Mat4[] {
  const locals = chain(q);
  const out: Mat4[] = [];
  let acc = mat4Identity();
  for (let i = 0; i < locals.length; i++) {
    acc = mat4Mul(acc, locals[i]);
    out.push(acc);
  }
  return out;
}

export function flange(q: Joints): Mat4 {
  const worlds = jointWorlds(q);
  return worlds[5];
}

export function tip(q: Joints): Mat4 {
  return mat4Mul(flange(q), mat4FromTranslation([0, 0, GRIP]));
}

export function eyePos(q: Joints): Vec3 {
  return mat4TransformPoint(flange(q), EYE);
}

function unwrapAngle(a: number, near: number): number {
  return a + Math.round((near - a) / TAU) * TAU;
}

export function solveIK(position: Vec3, rotation: Quat, hint: Joints): Joints {
  const axis = quatRotateVec3(rotation, [0, 0, 1]);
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
  const q2 = HALF_PI - theta2;
  const q3 = -theta3 - q2;

  const r3 = quatMul(quatFromRotY(q1), quatFromRotX(q2 + q3));
  const m = quatMul(quatInv(r3), rotation);
  const z = quatRotateVec3(m, [0, 0, 1]);
  const b = Math.acos(clamp(z[2], -1, 1));
  const candidates: [number, number][] =
    Math.abs(Math.sin(b)) < 1e-4
      ? [[hint[3], z[2] > 0 ? 0 : Math.PI]]
      : [
          [Math.atan2(z[0], -z[1]), b],
          [Math.atan2(z[0], -z[1]) + Math.PI, -b],
        ];
  let bestCost = Infinity;
  let bestJoints: Joints = [q1, q2, q3, 0, 0, 0];
  for (const [rawA, bCand] of candidates) {
    const a = unwrapAngle(rawA, hint[3]);
    const n = quatMul(quatInv(quatMul(quatFromRotZ(a), quatFromRotX(bCand))), m);
    const x = quatRotateVec3(n, [1, 0, 0]);
    const c = unwrapAngle(Math.atan2(x[1], x[0]), hint[5]);
    const cost = Math.abs(a - hint[3]) + 0.5 * Math.abs(c - hint[5]) + 0.3 * Math.abs(bCand - hint[4]);
    if (cost < bestCost) {
      bestCost = cost;
      bestJoints = [q1, q2, q3, a, bCand, c];
    }
  }
  return bestJoints;
}

export function frameQuat(x: Vec3, z: Vec3): Quat {
  const zn = v3Norm(z, [0, 0, 1]);
  const yn = v3Norm(v3Cross(zn, x), [0, 1, 0]);
  const xn = v3Cross(yn, zn);
  return quatFromMat3Cols(xn, yn, zn);
}

export function toolDown(fingers: Vec3): Quat {
  return frameQuat(fingers, [0, -1, 0]);
}

export function looking(look: Vec3, roll: number): Quat {
  const z = v3Norm(look, [0, 0, 1]);
  const side = v3Norm(v3Cross([0, 1, 0], z), [1, 0, 0]);
  return quatMul(quatFromAxisAngle(z, roll), frameQuat(side, z));
}

export function hull(circles: [Vec2, number][], segs = 48): Vec2[] {
  const points: Vec2[] = [];
  for (const [[cx, cy], r] of circles) {
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  points.sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
  const cross = (o: Vec2, a: Vec2, b: Vec2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Vec2[] = [];
  for (const p of points) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Vec2[] = [];
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

export function regularPolygon(radius: number, sides: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < sides; i++) {
    const a = HALF_PI + (i / sides) * TAU;
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return pts;
}
