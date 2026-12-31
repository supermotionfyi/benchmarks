import {
  CustomMesh3D,
  Extrude3D,
  Group3D,
  Mesh,
  Ring3D,
  Tube3D,
  composeMatrix,
  type Material3D,
  type Vec2,
  type Vec3,
} from "supermotion";
import {
  A1,
  A3,
  BASE_H,
  EYE,
  J2_UP,
  J4_AT,
  J6_OFFSET,
  L2,
  L3,
  OPEN,
  RAD2DEG,
  TAU,
  type Joints,
  clamp,
  hull,
  jointWorlds,
  linearToSrgb,
  mat4TransformPoint,
  quatFromRotationArc,
  quatToEulerYXZ,
  regularPolygon,
  smoothstep,
  srgbToLinear,
  v3Add,
  v3Dist,
  v3Lerp,
  v3Norm,
  v3Scale,
  v3Sub,
} from "./math3d";
import type { Expression } from "./story";
import { J1_DIGITS, PANEL_LETTERS } from "./letter-contours";

const MAT_WHITE: Material3D = {
  color: "#eeeeea",
  roughness: 0.36,
  metalness: 0.0,
  clearcoat: 0.7,
  clearcoatRoughness: 0.05,
};
const MAT_GRAPHITE: Material3D = { color: "#2c2d31", metalness: 1.0, roughness: 0.38 };
const MAT_CHROME: Material3D = { color: "#e0e3e7", metalness: 1.0, roughness: 0.1 };
const MAT_RUBBER: Material3D = { color: "#151517", metalness: 0.0, roughness: 0.85 };
const MAT_DARK: Material3D = { color: "#18191b", metalness: 1.0, roughness: 0.55 };
const MAT_YELLOW: Material3D = { color: "#f2bd00", metalness: 0.0, roughness: 0.45 };
const MAT_GLASS: Material3D = {
  color: "#05070a",
  metalness: 0.0,
  roughness: 0.03,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
};
const MAT_ORANGE_STRIP: Material3D = {
  color: "#111111",
  roughness: 0.5,
  emissive: "#ff4a00",
  emissiveIntensity: 1.6,
};
const MAT_MINT_LED: Material3D = {
  color: "#111111",
  roughness: 0.5,
  emissive: "#7dffb0",
  emissiveIntensity: 3.0,
};

const BEAM_COLOR: [number, number, number] = [
  srgbToLinear(1),
  srgbToLinear(0xd6 / 255),
  srgbToLinear(0xa8 / 255),
];

type MeshData = { positions: Vec3[]; normals: Vec3[]; uvs: Vec2[]; indices: number[] };

function splitSharpProfile(points: Vec2[], maxAngle: number): [Vec2, Vec2][] {
  const norm = (v: Vec2): Vec2 => {
    const len = Math.hypot(v[0], v[1]);
    return len > 0 ? [v[0] / len, v[1] / len] : [0, 0];
  };
  const segNormal = (i: number): Vec2 => {
    const d: Vec2 = [points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]];
    return norm([d[1], -d[0]]);
  };
  const out: [Vec2, Vec2][] = [[points[0], segNormal(0)]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = segNormal(i - 1);
    const b = segNormal(i);
    const da = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])));
    if ((a[0] === 0 && a[1] === 0) || (b[0] === 0 && b[1] === 0) || da > maxAngle) {
      out.push([points[i], a[0] === 0 && a[1] === 0 ? b : a]);
      out.push([points[i], b[0] === 0 && b[1] === 0 ? a : b]);
    } else {
      out.push([points[i], norm([a[0] + b[0], a[1] + b[1]])]);
    }
  }
  out.push([points[points.length - 1], segNormal(points.length - 2)]);
  return out;
}

function buildSharpLatheMesh(points: Vec2[], segments: number): MeshData {
  const profile = splitSharpProfile(points, (35 * Math.PI) / 180);
  const n = profile.length;
  const along: number[] = [0];
  for (let j = 1; j < n; j++) {
    along.push(along[j - 1] + Math.hypot(profile[j][0][0] - profile[j - 1][0][0], profile[j][0][1] - profile[j - 1][0][1]));
  }
  const length = Math.max(along[n - 1], 1e-38);
  const positions: Vec3[] = [];
  const normals: Vec3[] = [];
  const uvs: Vec2[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const phi = (i / segments) * TAU;
    const sn = Math.sin(phi), cs = Math.cos(phi);
    for (let j = 0; j < n; j++) {
      const [p, normal] = profile[j];
      positions.push([p[0] * sn, p[1], p[0] * cs]);
      const nl = Math.hypot(normal[0] * sn, normal[1], normal[0] * cs);
      normals.push(nl > 0 ? [(normal[0] * sn) / nl, normal[1] / nl, (normal[0] * cs) / nl] : [0, 1, 0]);
      uvs.push([i / segments, 1 - along[j] / length]);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < n - 1; j++) {
      if (profile[j][0][0] === profile[j + 1][0][0] && profile[j][0][1] === profile[j + 1][0][1]) continue;
      const a = j + i * n;
      indices.push(a, a + n, a + 1, a + n + 1, a + 1, a + n);
    }
  }
  return { positions, normals, uvs, indices };
}

function buildPartialSphere(radius: number, widthSegments: number, heightSegments: number, thetaLength: number): MeshData {
  const ws = Math.max(3, widthSegments);
  const hs = Math.max(2, heightSegments);
  const positions: Vec3[] = [];
  const normals: Vec3[] = [];
  const uvs: Vec2[] = [];
  const indices: number[] = [];
  for (let iy = 0; iy <= hs; iy++) {
    const v = iy / hs;
    const theta = v * thetaLength;
    for (let ix = 0; ix <= ws; ix++) {
      const u = ix / ws;
      const phi = u * TAU;
      const n: Vec3 = [-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta)];
      positions.push([n[0] * radius, n[1] * radius, n[2] * radius]);
      normals.push(n);
      uvs.push([u, v]);
    }
  }
  const row = ws + 1;
  for (let iy = 0; iy < hs; iy++) {
    for (let ix = 0; ix < ws; ix++) {
      const a = iy * row + ix;
      if (iy !== 0) indices.push(a + 1, a, a + row + 1);
      indices.push(a, a + row, a + row + 1);
    }
  }
  return { positions, normals, uvs, indices };
}

function flipShape(shape: Vec2[]): Vec2[] {
  return shape.map(([x, y]) => [-x, y]);
}

function signedArea(points: Vec2[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    area += p[0] * q[1] - q[0] * p[1];
  }
  return area * 0.5;
}

function norm2(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  return len > 1e-6 ? [x / len, y / len] : [0, 0];
}

function insetContour(shape: Vec2[], amount: number): Vec2[] {
  const c = signedArea(shape) < 0 ? [...shape].reverse() : shape;
  const n = c.length;
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const p = c[i];
    const prev = c[(i + n - 1) % n];
    const next = c[(i + 1) % n];
    const n0 = norm2(-(p[1] - prev[1]), p[0] - prev[0]);
    const n1 = norm2(-(next[1] - p[1]), next[0] - p[0]);
    const miter = norm2(n0[0] + n1[0], n0[1] + n1[1]);
    const dir = miter[0] === 0 && miter[1] === 0 ? n1 : miter;
    const dot = Math.max(dir[0] * n1[0] + dir[1] * n1[1], 0.5);
    out.push([p[0] + (dir[0] * amount) / dot, p[1] + (dir[1] * amount) / dot]);
  }
  return out;
}

function SidePlate(props: {
  shape: Vec2[];
  thickness: number;
  bevel: number;
  x: number;
  material: Material3D;
}) {
  const depth = Math.max(0.002, props.thickness - 2 * props.bevel);
  return (
    <Extrude3D
      contours={[insetContour(props.shape, props.bevel)]}
      depth={depth}
      bevelSize={props.bevel}
      bevelSegments={3}
      position={[props.x - depth * 0.5, 0, 0]}
      rotation={[0, 90, 0]}
      material={props.material}
    />
  );
}

type BoltData = { washers: number[][]; heads: number[][] };

function boltCircleData(count: number, radius: number, bolt: number, center: Vec3, normal: Vec3): BoltData {
  const q = quatFromRotationArc([0, 1, 0], normal);
  const rot = quatToEulerYXZ(q);
  const washers: number[][] = [];
  const heads: number[][] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    const lx = Math.cos(a) * radius;
    const lz = Math.sin(a) * radius;
    const washerPos = v3Add(center, rotateByNormal(normal, [lx, bolt * 0.12, lz]));
    const headPos = v3Add(center, rotateByNormal(normal, [lx, bolt * 0.62, lz]));
    washers.push(composeMatrix({ position: washerPos, rotation: rot, scale: [bolt * 1.35, bolt * 0.25, bolt * 1.35] }));
    heads.push(composeMatrix({ position: headPos, rotation: rot, scale: [bolt, bolt * 0.8, bolt] }));
  }
  return { washers, heads };
}

function mergeBoltData(...parts: BoltData[]): BoltData {
  return {
    washers: parts.flatMap((p) => p.washers),
    heads: parts.flatMap((p) => p.heads),
  };
}

function BoltCircle(props: { data: BoltData; material: Material3D }) {
  return (
    <Group3D>
      <Mesh geometry="frustum" args={[1, 1, 1, 16]} instances={{ matrices: props.data.washers }} material={props.material} />
      <Mesh geometry="frustum" args={[1, 1, 1, 6]} instances={{ matrices: props.data.heads }} material={props.material} />
    </Group3D>
  );
}

function rotateByNormal(normal: Vec3, v: Vec3): Vec3 {
  const q = quatFromRotationArc([0, 1, 0], normal);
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

function makeMotorData(at: Vec3, axis: Vec3, radius: number, length: number) {
  const q = quatFromRotationArc([0, 1, 0], axis);
  const rot = quatToEulerYXZ(q);
  const center = v3Add(at, v3Scale(axis, length * 0.5));
  const capAt = v3Add(at, v3Scale(axis, length + 0.015));
  const finMatrices: number[][] = [];
  const from = v3Add(at, v3Scale(axis, length * 0.15));
  const to = v3Add(at, v3Scale(axis, length * 0.75));
  for (let i = 0; i < 7; i++) {
    const p = v3Lerp(from, to, (i + 0.5) / 7);
    finMatrices.push(composeMatrix({ position: p, rotation: rot }));
  }
  const bolts = boltCircleData(6, radius * 0.7, 0.008, v3Add(at, v3Scale(axis, length + 0.03)), axis);
  const side: Vec3 = Math.abs(axis[1]) > 0.5 ? [0, 0, 1] : [0, 1, 0];
  const plugAt = v3Add(v3Add(at, v3Scale(axis, length * 0.85)), v3Scale(side, radius));
  const nutAt = v3Add(v3Add(at, v3Scale(axis, length * 0.85)), v3Scale(side, radius + 0.035));
  const nutRot = quatToEulerYXZ(quatFromRotationArc([0, 1, 0], side));
  return { center, capAt, rot, radius, length, finMatrices, bolts, plugAt, nutAt, nutRot };
}

function MotorMesh(props: { data: ReturnType<typeof makeMotorData> }) {
  const m = props.data;
  return (
    <Group3D>
      <Mesh
        geometry="frustum"
        args={[m.radius, m.radius, m.length, 48]}
        position={m.center}
        rotation={m.rot}
        material={MAT_WHITE}
      />
      <Mesh
        geometry="torus"
        args={[m.radius + 0.004, 0.008]}
        instances={{ matrices: m.finMatrices }}
        material={MAT_GRAPHITE}
      />
      <Mesh
        geometry="frustum"
        args={[m.radius * 0.92, m.radius * 0.92, 0.03, 48]}
        position={m.capAt}
        rotation={m.rot}
        material={MAT_GRAPHITE}
      />
      <BoltCircle data={m.bolts} material={MAT_CHROME} />
      <Mesh geometry="roundedBox" args={[0.05, 0.05, 0.05, 0.012]} position={m.plugAt} material={MAT_DARK} />
      <Mesh geometry="frustum" args={[0.016, 0.016, 0.03, 6]} position={m.nutAt} rotation={m.nutRot} material={MAT_CHROME} />
    </Group3D>
  );
}

function WarningSign(props: { at: Vec3; normal: Vec3; size: number }) {
  const rot = quatToEulerYXZ(quatFromRotationArc([0, 0, 1], props.normal));
  const triOuter = regularPolygon(props.size, 3);
  const triInner = regularPolygon(props.size * 0.78, 3);
  return (
    <Group3D position={props.at} rotation={rot}>
      <Extrude3D contours={[triOuter]} depth={0.003} position={[0, 0, -0.0015]} material={MAT_DARK} />
      <Extrude3D
        contours={[triInner]}
        depth={0.003}
        position={[0, -props.size * 0.04, 0.0005]}
        material={MAT_YELLOW}
      />
      <Mesh
        geometry="roundedBox"
        args={[props.size * 0.12, props.size * 0.42, 0.003, props.size * 0.03]}
        position={[0, props.size * 0.02, 0.004]}
        material={MAT_DARK}
      />
      <Mesh
        geometry="frustum"
        args={[props.size * 0.07, props.size * 0.07, 0.003, 12]}
        position={[0, -props.size * 0.32, 0.004]}
        rotation={[90, 0, 0]}
        material={MAT_DARK}
      />
    </Group3D>
  );
}

const COLUMN_PROFILE: Vec2[] = [
  [0, 0.05],
  [0.36, 0.05],
  [0.36, 0.09],
  [0.31, 0.13],
  [0.3, 0.37],
  [0.335, 0.405],
  [0.335, 0.45],
  [0, 0.45],
];

const COLUMN_MESH = buildSharpLatheMesh(COLUMN_PROFILE, 96);
const EYE_GLASS_MESH = buildPartialSphere(0.021, 32, 12, Math.PI / 3);

const ANCHOR_BOLTS = mergeBoltData(
  ...([
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ] as [number, number][]).map(([x, z]) =>
    boltCircleData(1, 0, 0.026, [x * 0.43, 0.05, z * 0.43], [0, 1, 0]),
  ),
);

const BASE_RIB_MATRICES = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * TAU;
  return composeMatrix({
    position: [Math.sin(a) * 0.3, 0.25, Math.cos(a) * 0.3],
    rotation: [0, a * RAD2DEG, 0],
  });
});

function buildDragChain(): number[][] {
  const pts: Vec3[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = t * Math.PI;
    pts.push([-0.9 * t, 0.06 + 0.16 * Math.sin(a) * (1 - t * 0.5), -0.45 - 0.55 * t]);
  }
  const mats: number[][] = [];
  for (let i = 0; i < 40; i += 2) {
    const dir = v3Norm(v3Sub(pts[i + 1], pts[i]), [1, 0, 0]);
    const mid = v3Lerp(pts[i], pts[i + 1], 0.5);
    const rot = quatToEulerYXZ(quatFromRotationArc([0, 0, 1], dir));
    mats.push(composeMatrix({ position: mid, rotation: rot }));
  }
  return mats;
}

const DRAG_CHAIN_MATRICES = buildDragChain();

const J1_BOLTS = boltCircleData(16, 0.3, 0.011, [0, 0.07, 0], [0, 1, 0]);
const J1_CHEEK = flipShape(
  hull([
    [[A1, J2_UP], 0.235],
    [[-0.08, 0.13], 0.22],
    [[0.18, 0.1], 0.2],
  ]),
);
const J1_INNER = flipShape(
  hull([
    [[A1, J2_UP], 0.17],
    [[-0.04, 0.16], 0.15],
  ]),
);
const J1_VENTS = Array.from({ length: 6 }, (_, i) =>
  composeMatrix({ position: [0, 0.08 + i * 0.022, 0.245] }),
);
const J1_MOTOR_BACK = makeMotorData([0, 0.1, -0.33], [0, 1, 0], 0.1, 0.3);
const J1_MOTOR_SIDE = makeMotorData([-0.33, J2_UP, A1], [-1, 0, 0], 0.125, 0.22);
const J1_AXLE_BOLTS = mergeBoltData(
  boltCircleData(10, 0.155, 0.01, [-0.302 * 1.03, J2_UP, A1], [-1, 0, 0]),
  boltCircleData(10, 0.155, 0.01, [0.302 * 1.03, J2_UP, A1], [1, 0, 0]),
);

const J2_BEAM = flipShape(
  hull([
    [[0, 0], 0.19],
    [[0, L2], 0.15],
  ]),
);
const J2_PANEL = flipShape(
  hull([
    [[0, 0.25], 0.1],
    [[0, L2 - 0.25], 0.08],
  ]),
);
const J2_CABLE: Vec3[] = Array.from({ length: 17 }, (_, i) => {
  const t = i / 16;
  return [0.09, 0.08 + t * (L2 - 0.16), -0.2 - 0.05 * Math.sin(t * Math.PI)];
});
const J2_CABLE2: Vec3[] = J2_CABLE.map((c) => [c[0] - 0.07, c[1], c[2] + 0.005]);

function buildConduitRings(path: Vec3[]): number[][] {
  const mats: number[][] = [];
  let along = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const len = v3Dist(a, b);
    const dir = v3Norm(v3Sub(b, a), [0, 1, 0]);
    const rot = quatToEulerYXZ(quatFromRotationArc([0, 1, 0], dir));
    let s = Math.max(0, 0.035 - along);
    while (s < len) {
      mats.push(composeMatrix({ position: v3Add(a, v3Scale(dir, s)), rotation: rot }));
      s += 0.035;
    }
    along = s - len;
  }
  return mats;
}

const J2_HOSE_RINGS = buildConduitRings(J2_CABLE);
const J2_CLAMPS = [1, 2, 3].map((i) =>
  composeMatrix({ position: [0.055, 0.08 + i * 0.25, -0.2 - 0.05 * Math.sin(((i * 0.25) / 0.9) * Math.PI)] }),
);
const J2_ELBOW_BOLTS = mergeBoltData(
  boltCircleData(8, 0.12, 0.009, [-0.19 * 1.06, L2, 0], [-1, 0, 0]),
  boltCircleData(8, 0.12, 0.009, [0.19 * 1.06, L2, 0], [1, 0, 0]),
);
const J2_MOTOR = makeMotorData([0.18, L2, 0], [1, 0, 0], 0.1, 0.16);

const J3_GRILLES = [
  ...Array.from({ length: 5 }, (_, i) => composeMatrix({ position: [0.152, A3, -0.26 + i * 0.03] })),
  ...Array.from({ length: 5 }, (_, i) => composeMatrix({ position: [-0.152, A3, -0.26 + i * 0.03] })),
];
const J3_WRIST_MOTORS = (
  [
    [-0.07, 0.07],
    [0.07, 0.07],
    [0, -0.07],
  ] as [number, number][]
).map(([x, y]) => makeMotorData([x, A3 + y, -0.35], [0, 0, -1], 0.05, 0.12));

const J4_BOLTS = boltCircleData(8, 0.075, 0.006, [0, 0, 0.18], [0, 0, 1]);
const J4_FORK = flipShape(
  hull([
    [[0.2, 0], 0.06],
    [[L3 - J4_AT, 0], 0.075],
  ]),
);

const J5_BOLTS = mergeBoltData(
  boltCircleData(5, 0.032, 0.005, [-0.104 * 1.08, 0, 0], [-1, 0, 0]),
  boltCircleData(5, 0.032, 0.005, [0.104 * 1.08, 0, 0], [1, 0, 0]),
);
const J6_FLANGE_BOLTS = boltCircleData(6, 0.05, 0.007, [0, 0, 0.022], [0, 0, 1]);
const J6_SCREWS = [-0.1, -0.05, 0.05, 0.1].map((x) => composeMatrix({ position: [x, -0.044, 0.104] }));
const J6_HOSE_L: Vec3[] = [
  [-0.07, -0.06, 0.08],
  [-0.056, -0.1, 0.03],
  [-0.028, -0.1, -0.05],
  [0, -0.08, -0.12],
];
const J6_HOSE_R: Vec3[] = [
  [0.07, -0.06, 0.08],
  [0.056, -0.1, 0.03],
  [0.028, -0.1, -0.05],
  [0, -0.08, -0.12],
];
function buildBeamGeometry(length: number, radius: number) {
  const CONES = 16;
  const rings = 16;
  const segs = 32;
  const positions: Vec3[] = [];
  const colors: [number, number, number, number][] = [];
  const indices: number[] = [];
  for (let k = 0; k < CONES; k++) {
    const scale = 1 - k / CONES;
    const base = positions.length;
    const cols = segs + 1;
    const n = rings + 1;
    for (let s = 0; s <= segs; s++) {
      const phi = (s / segs) * TAU;
      for (let i = 0; i <= rings; i++) {
        const along = 1 - i / rings;
        const rad = (0.004 + radius * along) * scale;
        const z = length * along;
        positions.push([rad * Math.sin(phi), rad * Math.cos(phi), z]);
        const fade = (Math.pow(1 - along, 1.6) * smoothstep(0, 0.06, along)) / CONES;
        const encoded = linearToSrgb(fade);
        colors.push([encoded, encoded, encoded, 1]);
      }
    }
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < n - 1; j++) {
        const a = base + j + i * n;
        indices.push(a, a + n, a + 1, a + n + 1, a + 1, a + n);
      }
    }
  }
  return { positions, colors, indices };
}

const BEAM_MESH = buildBeamGeometry(2.6, 0.8);

export function RobotArm(props: {
  q: () => Joints;
  gap: () => number;
  face: () => Expression;
}) {
  const qDeg = (i: number) => props.q()[i] * RAD2DEG;
  const clampedGap = () => clamp(props.gap(), 0, OPEN);

  const springData = () => {
    const worlds = jointWorlds(props.q());
    const a = mat4TransformPoint(worlds[0], [0, 0.16, -0.27]);
    const b = mat4TransformPoint(worlds[1], [0, 0.42, -0.19]);
    const dir = v3Norm(v3Sub(b, a), [0, 1, 0]);
    const negDir: Vec3 = [-dir[0], -dir[1], -dir[2]];
    return {
      a,
      b,
      rotA: quatToEulerYXZ(quatFromRotationArc([0, 1, 0], dir)),
      rotB: quatToEulerYXZ(quatFromRotationArc([0, 1, 0], negDir)),
    };
  };

  return (
    <Group3D>
      <Mesh geometry="roundedBox" args={[1.0, 0.05, 1.0, 0.02]} position={[0, 0.025, 0]} material={MAT_GRAPHITE} />
      <BoltCircle data={ANCHOR_BOLTS} material={MAT_CHROME} />
      <CustomMesh3D
        positions={COLUMN_MESH.positions}
        normals={COLUMN_MESH.normals}
        uvs={COLUMN_MESH.uvs}
        indices={COLUMN_MESH.indices}
        material={MAT_WHITE}
      />
      <Mesh
        geometry="roundedBox"
        args={[0.014, 0.2, 0.045, 0.005]}
        instances={{ matrices: BASE_RIB_MATRICES }}
        material={MAT_GRAPHITE}
      />
      <Mesh
        geometry="torus"
        args={[0.336, 0.008]}
        position={[0, 0.385, 0]}
        material={() => ({
          color: "#111111",
          roughness: 0.5,
          emissive: "#ff4a00",
          emissiveIntensity: props.face().ring,
        })}
      />
      <Mesh geometry="roundedBox" args={[0.18, 0.14, 0.1, 0.02]} position={[0, 0.2, -0.32]} material={MAT_DARK} />
      <Mesh
        geometry="roundedBox"
        args={[0.09, 0.05, 0.06, 0.01]}
        instances={{ matrices: DRAG_CHAIN_MATRICES }}
        material={MAT_DARK}
      />
      <Mesh geometry="roundedBox" args={[0.32, 0.16, 0.24, 0.03]} position={[-0.98, 0.08, -1.02]} material={MAT_GRAPHITE} />
      <Mesh geometry="roundedBox" args={[0.2, 0.004, 0.12, 0.002]} position={[-0.98, 0.162, -1.02]} material={MAT_YELLOW} />

      <Group3D position={[0, BASE_H, 0]} rotation={() => [0, qDeg(0), 0]}>
        <Mesh geometry="frustum" args={[0.345, 0.34, 0.07, 96]} position={[0, 0.035, 0]} material={MAT_GRAPHITE} />
        <BoltCircle data={J1_BOLTS} material={MAT_CHROME} />
        <SidePlate shape={J1_CHEEK} thickness={0.09} bevel={0.025} x={-0.25} material={MAT_WHITE} />
        <SidePlate shape={J1_CHEEK} thickness={0.09} bevel={0.025} x={0.25} material={MAT_WHITE} />
        <SidePlate shape={J1_INNER} thickness={0.02} bevel={0.006} x={-0.31} material={MAT_GRAPHITE} />
        <SidePlate shape={J1_INNER} thickness={0.02} bevel={0.006} x={0.31} material={MAT_GRAPHITE} />
        <Mesh geometry="roundedBox" args={[0.42, 0.18, 0.44, 0.05]} position={[0, 0.13, 0.02]} material={MAT_WHITE} />
        <Mesh geometry="roundedBox" args={[0.22, 0.012, 0.01, 0.004]} instances={{ matrices: J1_VENTS }} material={MAT_DARK} />
        <MotorMesh data={J1_MOTOR_BACK} />
        <MotorMesh data={J1_MOTOR_SIDE} />
        <Mesh
          geometry="frustum"
          args={[0.2, 0.2, 0.42, 48]}
          position={[0, J2_UP, A1]}
          rotation={[0, 0, 90]}
          material={MAT_GRAPHITE}
        />
        <Mesh
          geometry="frustum"
          args={[0.12, 0.12, 0.02, 48]}
          position={[-0.302, J2_UP, A1]}
          rotation={[0, 0, 90]}
          material={MAT_CHROME}
        />
        <Mesh
          geometry="frustum"
          args={[0.12, 0.12, 0.02, 48]}
          position={[0.302, J2_UP, A1]}
          rotation={[0, 0, 90]}
          material={MAT_CHROME}
        />
        <BoltCircle data={J1_AXLE_BOLTS} material={MAT_CHROME} />
        <WarningSign at={[0.3, 0.17, -0.02]} normal={[1, 0, 0]} size={0.045} />
        <Group3D position={[-0.3, 0.18, -0.03]} rotation={[0, -90, 0]}>
          <Extrude3D
            contours={J1_DIGITS}
            depth={0.0036}
            bevelSize={0.0012}
            bevelSegments={2}
            position={[0, 0, -0.0018]}
            material={MAT_DARK}
          />
        </Group3D>

        <Group3D position={[0, J2_UP, A1]} rotation={() => [qDeg(1), 0, 0]}>
          <SidePlate shape={J2_BEAM} thickness={0.3} bevel={0.035} x={0} material={MAT_WHITE} />
          <SidePlate shape={J2_PANEL} thickness={0.016} bevel={0.005} x={-0.155} material={MAT_GRAPHITE} />
          <SidePlate shape={J2_PANEL} thickness={0.016} bevel={0.005} x={0.155} material={MAT_GRAPHITE} />
          {([-1, 1] as const).map((side) => (
            <Group3D
              position={[side * 0.155 * 1.06, L2 * 0.52, 0]}
              rotation={[0, side * 90, 90]}
            >
              <Extrude3D
                contours={PANEL_LETTERS}
                depth={0.0036}
                bevelSize={0.0012}
                bevelSegments={2}
                position={[0, 0, -0.0018]}
                material={MAT_CHROME}
              />
            </Group3D>
          ))}
          <Mesh
            geometry="roundedBox"
            args={[0.004, L2 * 0.5, 0.012, 0.002]}
            position={[0.165, L2 * 0.5, 0.11]}
            material={MAT_ORANGE_STRIP}
          />
          <Tube3D path={J2_CABLE} radius={0.024} radialSegments={14} material={MAT_RUBBER} />
          <Mesh
            geometry="torus"
            args={[0.02448, 0.00432]}
            instances={{ matrices: J2_HOSE_RINGS }}
            material={MAT_RUBBER}
          />
          <Tube3D path={J2_CABLE2} radius={0.014} radialSegments={12} material={MAT_DARK} />
          <Mesh
            geometry="roundedBox"
            args={[0.16, 0.03, 0.07, 0.01]}
            instances={{ matrices: J2_CLAMPS }}
            material={MAT_CHROME}
          />
          <Mesh geometry="torus" args={[0.022, 0.006]} position={[0, 0.35, 0.17]} rotation={[90, 0, 0]} material={MAT_CHROME} />
          <Mesh geometry="torus" args={[0.022, 0.006]} position={[0, 0.75, 0.17]} rotation={[90, 0, 0]} material={MAT_CHROME} />
          <Mesh
            geometry="frustum"
            args={[0.16, 0.16, 0.36, 48]}
            position={[0, L2, 0]}
            rotation={[0, 0, 90]}
            material={MAT_GRAPHITE}
          />
          <Mesh
            geometry="frustum"
            args={[0.09, 0.09, 0.02, 48]}
            position={[-0.19, L2, 0]}
            rotation={[0, 0, 90]}
            material={MAT_CHROME}
          />
          <Mesh
            geometry="frustum"
            args={[0.09, 0.09, 0.02, 48]}
            position={[0.19, L2, 0]}
            rotation={[0, 0, 90]}
            material={MAT_CHROME}
          />
          <BoltCircle data={J2_ELBOW_BOLTS} material={MAT_CHROME} />
          <MotorMesh data={J2_MOTOR} />

          <Group3D position={[0, L2, 0]} rotation={() => [qDeg(2), 0, 0]}>
            <Mesh geometry="roundedBox" args={[0.3, 0.3, 0.34, 0.07]} position={[0, A3, -0.18]} material={MAT_WHITE} />
            <Mesh
              geometry="roundedBox"
              args={[0.012, 0.16, 0.01, 0.004]}
              instances={{ matrices: J3_GRILLES }}
              material={MAT_DARK}
            />
            {J3_WRIST_MOTORS.map((m) => (
              <MotorMesh data={m} />
            ))}
            <Mesh geometry="frustum" args={[0.13, 0.105, 0.5, 64]} position={[0, A3, 0.27]} rotation={[90, 0, 0]} material={MAT_WHITE} />
            <Mesh geometry="torus" args={[0.11, 0.012]} position={[0, A3, 0.535]} rotation={[90, 0, 0]} material={MAT_GRAPHITE} />
            <Mesh geometry="sphere" args={[0.007]} position={[0, A3 + 0.12, 0.2]} material={MAT_MINT_LED} />
            <Mesh geometry="sphere" args={[0.007]} position={[0, A3 + 0.12, 0.23]} material={MAT_MINT_LED} />
            <Mesh geometry="sphere" args={[0.007]} position={[0, A3 + 0.12, 0.26]} material={MAT_MINT_LED} />
            <WarningSign at={[0.118, A3 + 0.02, 0.35]} normal={[1, 0, 0]} size={0.035} />

            <Group3D position={[0, A3, J4_AT]} rotation={() => [0, 0, qDeg(3)]}>
              <Mesh geometry="torus" args={[0.1, 0.01]} position={[0, 0, -0.06]} rotation={[90, 0, 0]} material={MAT_GRAPHITE} />
              <Mesh geometry="frustum" args={[0.1, 0.095, 0.24, 64]} position={[0, 0, 0.06]} rotation={[90, 0, 0]} material={MAT_WHITE} />
              <Mesh geometry="torus" args={[0.092, 0.008]} position={[0, 0, 0.19]} material={MAT_GRAPHITE} />
              <BoltCircle data={J4_BOLTS} material={MAT_CHROME} />
              <SidePlate shape={J4_FORK} thickness={0.03} bevel={0.008} x={-0.085} material={MAT_GRAPHITE} />
              <SidePlate shape={J4_FORK} thickness={0.03} bevel={0.008} x={0.085} material={MAT_GRAPHITE} />

              <Group3D position={[0, 0, L3 - J4_AT]} rotation={() => [qDeg(4), 0, 0]}>
                <Mesh geometry="frustum" args={[0.065, 0.065, 0.14, 48]} rotation={[0, 0, 90]} material={MAT_WHITE} />
                <Mesh
                  geometry="frustum"
                  args={[0.045, 0.045, 0.012, 48]}
                  position={[-0.104, 0, 0]}
                  rotation={[0, 0, 90]}
                  material={MAT_CHROME}
                />
                <Mesh
                  geometry="frustum"
                  args={[0.045, 0.045, 0.012, 48]}
                  position={[0.104, 0, 0]}
                  rotation={[0, 0, 90]}
                  material={MAT_CHROME}
                />
                <BoltCircle data={J5_BOLTS} material={MAT_DARK} />
                <Mesh geometry="frustum" args={[0.06, 0.055, 0.13, 48]} position={[0, 0, 0.08]} rotation={[90, 0, 0]} material={MAT_WHITE} />

                <Group3D position={[0, 0, J6_OFFSET]} rotation={() => [0, 0, qDeg(5)]}>
                  <Mesh
                    geometry="frustum"
                    args={[0.068, 0.068, 0.022, 48]}
                    position={[0, 0, 0.011]}
                    rotation={[90, 0, 0]}
                    material={MAT_CHROME}
                  />
                  <BoltCircle data={J6_FLANGE_BOLTS} material={MAT_DARK} />
                  <Mesh
                    geometry="frustum"
                    args={[0.058, 0.058, 0.03, 48]}
                    position={[0, 0, 0.04]}
                    rotation={[90, 0, 0]}
                    material={MAT_GRAPHITE}
                  />
                  <Mesh geometry="torus" args={[0.058, 0.004]} position={[0, 0, 0.056]} material={MAT_CHROME} />
                  <Mesh geometry="roundedBox" args={[0.26, 0.085, 0.08, 0.02]} position={[0, 0, 0.104]} material={MAT_GRAPHITE} />
                  <Mesh geometry="roundedBox" args={[0.24, 0.016, 0.014, 0.005]} position={[0, 0.035, 0.15]} material={MAT_CHROME} />
                  <Mesh geometry="roundedBox" args={[0.24, 0.016, 0.014, 0.005]} position={[0, -0.035, 0.15]} material={MAT_CHROME} />
                  <Mesh
                    geometry="frustum"
                    args={[0.006, 0.006, 0.006, 6]}
                    instances={{ matrices: J6_SCREWS }}
                    material={MAT_CHROME}
                  />
                  <Mesh
                    geometry="frustum"
                    args={[0.011, 0.011, 0.03, 12]}
                    position={[-0.07, -0.05, 0.08]}
                    rotation={[180, 0, 0]}
                    material={MAT_CHROME}
                  />
                  <Mesh
                    geometry="frustum"
                    args={[0.011, 0.011, 0.03, 12]}
                    position={[0.07, -0.05, 0.08]}
                    rotation={[180, 0, 0]}
                    material={MAT_CHROME}
                  />
                  <Tube3D path={J6_HOSE_L} radius={0.007} radialSegments={8} material={MAT_RUBBER} />
                  <Tube3D path={J6_HOSE_R} radius={0.007} radialSegments={8} material={MAT_RUBBER} />
                  <Mesh
                    geometry="sphere"
                    args={[0.008]}
                    position={[0.11, -0.043, 0.09]}
                    material={() => ({
                      color: "#111111",
                      roughness: 0.5,
                      emissive: "#ff4a00",
                      emissiveIntensity: props.face().status,
                    })}
                  />

                  <Mesh
                    geometry="roundedBox"
                    args={[0.11, 0.06, 0.09, 0.018]}
                    position={[EYE[0], EYE[1] - 0.002, EYE[2] - 0.04]}
                    material={MAT_WHITE}
                  />
                  <Mesh
                    geometry="frustum"
                    args={[0.03, 0.026, 0.03, 40]}
                    position={[EYE[0], EYE[1], EYE[2] + 0.015]}
                    rotation={[90, 0, 0]}
                    material={MAT_GRAPHITE}
                  />
                  <Mesh
                    geometry="torus"
                    args={[0.024, 0.004]}
                    position={[EYE[0], EYE[1], EYE[2] + 0.03]}
                    rotation={[90, 0, 0]}
                    material={MAT_CHROME}
                  />
                  <CustomMesh3D
                    positions={EYE_GLASS_MESH.positions}
                    normals={EYE_GLASS_MESH.normals}
                    uvs={EYE_GLASS_MESH.uvs}
                    indices={EYE_GLASS_MESH.indices}
                    position={[EYE[0], EYE[1], EYE[2] + 0.02]}
                    rotation={[90, 0, 0]}
                    material={MAT_GLASS}
                  />
                  <Ring3D
                    innerRadius={0}
                    outerRadius={0.008}
                    segments={24}
                    position={[EYE[0], EYE[1], EYE[2] + 0.0325]}
                    scale={() => [1, Math.max(0.05, props.face().lid), 1]}
                    material={() => ({
                      color: "#111111",
                      roughness: 0.5,
                      emissive: "#ffb070",
                      emissiveIntensity: props.face().eye,
                    })}
                  />
                  <Mesh
                    geometry="roundedBox"
                    args={[0.056, 0.03, 0.006, 0.003]}
                    position={() => [EYE[0], EYE[1] + 0.012 + 0.018 * clamp(props.face().lid, 0, 1), EYE[2] + 0.036]}
                    scale={() => [1, 1 - 0.7 * clamp(props.face().lid, 0, 1), 1]}
                    material={MAT_GRAPHITE}
                  />

                  {() => {
                    const f = props.face();
                    const b = f.eye * clamp(f.lid, 0, 1) * f.beam;
                    if (b <= 0) return null;
                    return (
                      <CustomMesh3D
                        positions={BEAM_MESH.positions}
                        indices={BEAM_MESH.indices}
                        colors={BEAM_MESH.colors}
                        position={[EYE[0], EYE[1], EYE[2] + 0.034]}
                        castShadow={false}
                        receiveShadow={false}
                        material={() => {
                          const cur = props.face();
                          const amount = cur.eye * clamp(cur.lid, 0, 1) * cur.beam * 0.05;
                          return {
                            color: [
                              linearToSrgb(BEAM_COLOR[0] * amount),
                              linearToSrgb(BEAM_COLOR[1] * amount),
                              linearToSrgb(BEAM_COLOR[2] * amount),
                              1,
                            ],
                            unlit: true,
                            blending: "additive",
                          };
                        }}
                      />
                    );
                  }}

                  {([-1, 1] as const).map((side) => (
                    <Group3D position={() => [side * clampedGap(), 0, 0]}>
                      <Mesh
                        geometry="roundedBox"
                        args={[0.03, 0.06, 0.07, 0.008]}
                        position={[side * 0.015, 0, 0.155]}
                        material={MAT_GRAPHITE}
                      />
                      <Mesh
                        geometry="roundedBox"
                        args={[0.024, 0.055, 0.12, 0.007]}
                        position={[side * 0.012, 0, 0.215]}
                        material={MAT_WHITE}
                      />
                      <Mesh
                        geometry="roundedBox"
                        args={[0.008, 0.05, 0.06, 0.003]}
                        position={[-side * 0.003, 0, 0.245]}
                        material={MAT_RUBBER}
                      />
                      <Mesh
                        geometry="frustum"
                        args={[0.005, 0.005, 0.004, 6]}
                        position={[side * 0.031, 0, 0.14]}
                        rotation={[0, 0, side * 90]}
                        material={MAT_CHROME}
                      />
                      <Mesh
                        geometry="frustum"
                        args={[0.005, 0.005, 0.004, 6]}
                        position={[side * 0.031, 0, 0.17]}
                        rotation={[0, 0, side * 90]}
                        material={MAT_CHROME}
                      />
                    </Group3D>
                  ))}
                </Group3D>
              </Group3D>
            </Group3D>
          </Group3D>
        </Group3D>
      </Group3D>

      <Group3D position={() => springData().a} rotation={() => springData().rotA}>
        <Mesh geometry="frustum" args={[0.045, 0.045, 0.42, 32]} position={[0, 0.21, 0]} material={MAT_GRAPHITE} />
        <Mesh geometry="torus" args={[0.046, 0.005]} position={[0, 0.4, 0]} rotation={[90, 0, 0]} material={MAT_CHROME} />
        <Mesh geometry="sphere" args={[0.05]} material={MAT_CHROME} />
      </Group3D>
      <Group3D position={() => springData().b} rotation={() => springData().rotB}>
        <Mesh geometry="frustum" args={[0.018, 0.018, 0.45, 16]} position={[0, 0.225, 0]} material={MAT_CHROME} />
        <Mesh geometry="sphere" args={[0.035]} material={MAT_CHROME} />
      </Group3D>
    </Group3D>
  );
}
