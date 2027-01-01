export type Vec3 = readonly [number, number, number];

export type CatalogCard = {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly atlas: readonly [number, number, number, number];
  readonly center: Vec3;
  readonly right: Vec3;
  readonly down: Vec3;
  readonly centerMotion: Vec3;
  readonly rightMotion: Vec3;
  readonly downMotion: Vec3;
  readonly hero: number;
};

export type CatalogFrame = {
  readonly cards: readonly CatalogCard[];
  readonly portalClip: string;
  readonly shutter: number;
};

export const PORTAL_TILE = 85;
export const PORTAL: readonly [number, number] = [2605.0, 1088.0];
const PIXELS_PER_UNIT = 768.0;
const FOCAL = 1.6 * 1080.0;

const RECTS: readonly (readonly [number, number, number, number])[] = [
  [-175.0, 5.0, 438.0, 114.0],
  [275.0, 5.0, 518.0, 114.0],
  [805.0, 5.0, 438.0, 114.0],
  [1255.0, 5.0, 438.0, 114.0],
  [1705.0, 5.0, 452.0, 114.0],
  [2169.0, 5.0, 438.0, 114.0],
  [2619.0, 5.0, 438.0, 114.0],
  [3069.0, 5.0, 438.0, 114.0],
  [3519.0, 5.0, 438.0, 114.0],
  [3969.0, 5.0, 518.0, 114.0],
  [-15.0, 133.0, 438.0, 114.0],
  [435.0, 133.0, 438.0, 114.0],
  [885.0, 133.0, 438.0, 114.0],
  [1335.0, 133.0, 562.0, 114.0],
  [1909.0, 133.0, 438.0, 114.0],
  [2359.0, 133.0, 438.0, 114.0],
  [2809.0, 133.0, 438.0, 114.0],
  [3259.0, 133.0, 438.0, 114.0],
  [3709.0, 133.0, 438.0, 114.0],
  [-240.0, 261.0, 438.0, 114.0],
  [210.0, 261.0, 496.0, 114.0],
  [718.0, 261.0, 438.0, 114.0],
  [1168.0, 261.0, 438.0, 114.0],
  [1618.0, 261.0, 438.0, 114.0],
  [2068.0, 261.0, 438.0, 114.0],
  [2518.0, 261.0, 438.0, 114.0],
  [2968.0, 261.0, 438.0, 114.0],
  [3418.0, 261.0, 438.0, 114.0],
  [3868.0, 261.0, 496.0, 114.0],
  [-80.0, 389.0, 438.0, 114.0],
  [370.0, 389.0, 438.0, 114.0],
  [820.0, 389.0, 438.0, 114.0],
  [1270.0, 389.0, 438.0, 114.0],
  [1720.0, 389.0, 518.0, 114.0],
  [2250.0, 389.0, 438.0, 114.0],
  [2700.0, 389.0, 438.0, 114.0],
  [3150.0, 389.0, 452.0, 114.0],
  [3614.0, 389.0, 438.0, 114.0],
  [4064.0, 389.0, 438.0, 114.0],
  [-175.0, 517.0, 438.0, 114.0],
  [275.0, 517.0, 438.0, 114.0],
  [725.0, 517.0, 438.0, 114.0],
  [1175.0, 517.0, 438.0, 114.0],
  [1625.0, 517.0, 438.0, 114.0],
  [2075.0, 517.0, 438.0, 114.0],
  [2525.0, 517.0, 562.0, 114.0],
  [3099.0, 517.0, 438.0, 114.0],
  [3549.0, 517.0, 438.0, 114.0],
  [3999.0, 517.0, 438.0, 114.0],
  [-15.0, 645.0, 438.0, 114.0],
  [435.0, 645.0, 438.0, 114.0],
  [885.0, 645.0, 438.0, 114.0],
  [1335.0, 645.0, 438.0, 114.0],
  [1785.0, 645.0, 496.0, 114.0],
  [2293.0, 645.0, 438.0, 114.0],
  [2743.0, 645.0, 438.0, 114.0],
  [3193.0, 645.0, 438.0, 114.0],
  [3643.0, 645.0, 438.0, 114.0],
  [4093.0, 645.0, 438.0, 114.0],
  [-240.0, 773.0, 438.0, 114.0],
  [210.0, 773.0, 438.0, 114.0],
  [660.0, 773.0, 452.0, 114.0],
  [1124.0, 773.0, 438.0, 114.0],
  [1574.0, 773.0, 438.0, 114.0],
  [2024.0, 773.0, 438.0, 114.0],
  [2474.0, 773.0, 438.0, 114.0],
  [2924.0, 773.0, 518.0, 114.0],
  [3454.0, 773.0, 438.0, 114.0],
  [3904.0, 773.0, 438.0, 114.0],
  [-80.0, 901.0, 438.0, 114.0],
  [370.0, 901.0, 562.0, 114.0],
  [944.0, 901.0, 438.0, 114.0],
  [1394.0, 901.0, 438.0, 114.0],
  [1844.0, 901.0, 438.0, 114.0],
  [2294.0, 901.0, 438.0, 114.0],
  [2744.0, 901.0, 438.0, 114.0],
  [3194.0, 901.0, 438.0, 114.0],
  [3644.0, 901.0, 438.0, 114.0],
  [4094.0, 901.0, 562.0, 114.0],
  [-175.0, 1029.0, 438.0, 114.0],
  [275.0, 1029.0, 438.0, 114.0],
  [725.0, 1029.0, 438.0, 114.0],
  [1175.0, 1029.0, 438.0, 114.0],
  [1625.0, 1029.0, 438.0, 114.0],
  [2075.0, 1029.0, 438.0, 114.0],
  [2525.0, 1029.0, 518.0, 114.0],
  [3055.0, 1029.0, 496.0, 114.0],
  [3563.0, 1029.0, 438.0, 114.0],
  [4013.0, 1029.0, 438.0, 114.0],
  [-15.0, 1157.0, 438.0, 114.0],
  [435.0, 1157.0, 438.0, 114.0],
  [885.0, 1157.0, 518.0, 114.0],
  [1415.0, 1157.0, 438.0, 114.0],
  [1865.0, 1157.0, 438.0, 114.0],
  [2315.0, 1157.0, 452.0, 114.0],
  [2779.0, 1157.0, 438.0, 114.0],
  [3229.0, 1157.0, 438.0, 114.0],
  [3679.0, 1157.0, 438.0, 114.0],
  [-240.0, 1285.0, 438.0, 114.0],
  [210.0, 1285.0, 438.0, 114.0],
  [660.0, 1285.0, 438.0, 114.0],
  [1110.0, 1285.0, 438.0, 114.0],
  [1560.0, 1285.0, 562.0, 114.0],
  [2134.0, 1285.0, 438.0, 114.0],
  [2584.0, 1285.0, 438.0, 114.0],
  [3034.0, 1285.0, 438.0, 114.0],
  [3484.0, 1285.0, 438.0, 114.0],
  [3934.0, 1285.0, 438.0, 114.0],
  [-80.0, 1413.0, 438.0, 114.0],
  [370.0, 1413.0, 438.0, 114.0],
  [820.0, 1413.0, 496.0, 114.0],
  [1328.0, 1413.0, 438.0, 114.0],
  [1778.0, 1413.0, 438.0, 114.0],
  [2228.0, 1413.0, 438.0, 114.0],
  [2678.0, 1413.0, 438.0, 114.0],
  [3128.0, 1413.0, 438.0, 114.0],
  [3578.0, 1413.0, 438.0, 114.0],
  [4028.0, 1413.0, 438.0, 114.0],
  [-175.0, 1541.0, 452.0, 114.0],
  [289.0, 1541.0, 438.0, 114.0],
  [739.0, 1541.0, 438.0, 114.0],
  [1189.0, 1541.0, 438.0, 114.0],
  [1639.0, 1541.0, 438.0, 114.0],
  [2089.0, 1541.0, 518.0, 114.0],
  [2619.0, 1541.0, 438.0, 114.0],
  [3069.0, 1541.0, 438.0, 114.0],
  [3519.0, 1541.0, 452.0, 114.0],
  [3983.0, 1541.0, 438.0, 114.0],
  [-15.0, 1669.0, 438.0, 114.0],
  [435.0, 1669.0, 438.0, 114.0],
  [885.0, 1669.0, 438.0, 114.0],
  [1335.0, 1669.0, 438.0, 114.0],
  [1785.0, 1669.0, 438.0, 114.0],
  [2235.0, 1669.0, 438.0, 114.0],
  [2685.0, 1669.0, 438.0, 114.0],
  [3135.0, 1669.0, 562.0, 114.0],
  [3709.0, 1669.0, 438.0, 114.0],
  [-240.0, 1797.0, 438.0, 114.0],
  [210.0, 1797.0, 438.0, 114.0],
  [660.0, 1797.0, 438.0, 114.0],
  [1110.0, 1797.0, 438.0, 114.0],
  [1560.0, 1797.0, 438.0, 114.0],
  [2010.0, 1797.0, 496.0, 114.0],
  [2518.0, 1797.0, 438.0, 114.0],
  [2968.0, 1797.0, 438.0, 114.0],
  [3418.0, 1797.0, 438.0, 114.0],
  [3868.0, 1797.0, 438.0, 114.0],
  [-80.0, 1925.0, 518.0, 114.0],
  [450.0, 1925.0, 438.0, 114.0],
  [900.0, 1925.0, 438.0, 114.0],
  [1350.0, 1925.0, 452.0, 114.0],
  [1814.0, 1925.0, 438.0, 114.0],
  [2264.0, 1925.0, 438.0, 114.0],
  [2714.0, 1925.0, 438.0, 114.0],
  [3164.0, 1925.0, 438.0, 114.0],
  [3614.0, 1925.0, 518.0, 114.0],
];

type Pose = { center: Vec3; right: Vec3; down: Vec3 };

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function mul(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function turn(p: Vec3, a: number, b: number, angle: number): Vec3 {
  const out: [number, number, number] = [p[0], p[1], p[2]];
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  out[a] = c * p[a] - s * p[b];
  out[b] = s * p[a] + c * p[b];
  return out;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smooth(start: number, end: number, value: number): number {
  const t = clamp((value - start) / (end - start), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

function hashRand(index: number, salt: number): number {
  return ((index * 73 + salt * 151 + index * index * 17) % 997) / 997.0;
}

function poseWorld(index: number, frame: number): Pose {
  const [x, y, w, h] = RECTS[index];
  const amount = smooth(23.0 + hashRand(index, 1) * 3.0, 38.0, frame);
  const drift = smooth(36.0, 49.0, frame);
  const r = (salt: number) => hashRand(index, salt) * 2.0 - 1.0;
  let angles: [number, number, number] = [r(2) * 0.24, r(3) * 0.28, r(4) * 0.060];
  let offset: [number, number, number] = [r(5) * 0.042, r(6) * 0.035, r(7) * 0.19 - 0.035];
  offset[1] += drift * (0.018 + hashRand(index, 8) * 0.035);
  if (index === PORTAL_TILE) {
    angles = [0.10, -0.13, 0.045];
    offset = [-0.01, 0.015, -0.13];
  }
  const rotate = (p: Vec3): Vec3 => {
    const p1 = turn(p, 1, 2, angles[0] * amount);
    const p2 = turn(p1, 0, 2, angles[1] * amount);
    return turn(p2, 0, 1, angles[2] * amount);
  };
  return {
    center: add([(x + w * 0.5) / PIXELS_PER_UNIT, (y + h * 0.5) / PIXELS_PER_UNIT, 0.0], mul(offset, amount)),
    right: rotate([1.0, 0.0, 0.0]),
    down: rotate([0.0, 1.0, 0.0]),
  };
}

function posePoint(pose: Pose, x: number, y: number): Vec3 {
  return add(pose.center, add(mul(pose.right, x), mul(pose.down, y)));
}

type Cam = { origin: Vec3; angles: Vec3 };

function createCamera(frame: number): Cam {
  const entering = Math.pow(1.0 - clamp(frame / 18.0, 0.0, 1.0), 2);
  const leaving = smooth(39.0, 47.0, frame) * (1.0 - smooth(48.0, 50.0, frame));
  let distance: number;
  if (frame < 18.0) {
    distance = 2.25 - 2.01 * entering;
  } else if (frame < 43.0) {
    distance = 2.25;
  } else if (frame < 48.0) {
    distance = 2.25 - 1.80 * Math.pow((frame - 43.0) / 5.0, 1.6);
  } else if (frame < 49.0) {
    distance = 0.45 - 0.19 * (frame - 48.0);
  } else {
    distance = 0.26 - 0.155 * clamp(frame - 49.0, 0.0, 1.0);
  }
  const [x, y, w, h] = RECTS[PORTAL_TILE];
  const hero = posePoint(
    poseWorld(PORTAL_TILE, frame),
    (PORTAL[0] - x - w * 0.5) / PIXELS_PER_UNIT,
    (PORTAL[1] - y - h * 0.5) / PIXELS_PER_UNIT,
  );
  const base: Vec3 = [(2360.0 - 100.0 * entering) / PIXELS_PER_UNIT, 1100.0 / PIXELS_PER_UNIT, 0.0];
  const target = add(base, mul(sub(hero, base), smooth(40.0, 49.0, frame)));
  const angles: Vec3 = [
    0.20 * entering - 0.10 * leaving,
    -0.48 * entering + 0.25 * leaving,
    0.12 * entering - 0.025 * leaving,
  ];
  const forward = turn(turn([0.0, 0.0, 1.0], 0, 2, angles[1]), 1, 2, angles[2]);
  return { origin: sub(target, mul(forward, distance)), angles };
}

function camDirection(cam: Cam, p: Vec3): Vec3 {
  const p1 = turn(p, 1, 2, -cam.angles[2]);
  const p2 = turn(p1, 0, 2, -cam.angles[1]);
  return turn(p2, 0, 1, -cam.angles[0]);
}

function camPose(cam: Cam, pose: Pose): Pose {
  return {
    center: camDirection(cam, sub(pose.center, cam.origin)),
    right: camDirection(cam, pose.right),
    down: camDirection(cam, pose.down),
  };
}

function project(p: Vec3): [number, number] {
  return [960.0 + (FOCAL * p[0]) / p[2], 540.0 + (FOCAL * p[1]) / p[2]];
}

function buildCard(index: number, start: number, end: number): CatalogCard | null {
  const pose = camPose(createCamera(start), poseWorld(index, start));
  const last = camPose(createCamera(end), poseWorld(index, end));
  const [, , width, height] = RECTS[index];
  let loX = Infinity;
  let loY = Infinity;
  let hiX = -Infinity;
  let hiY = -Infinity;
  const cornerOffsets: readonly [number, number][] = [
    [-1.0, -1.0],
    [1.0, -1.0],
    [1.0, 1.0],
    [-1.0, 1.0],
  ];
  for (const sample of [pose, last]) {
    const corners = cornerOffsets.map(([sx, sy]) =>
      posePoint(sample, (sx * width) / (2.0 * PIXELS_PER_UNIT), (sy * height) / (2.0 * PIXELS_PER_UNIT)),
    );
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      const pts: Vec3[] = [];
      if (a[2] >= 0.01) pts.push(a);
      if ((a[2] >= 0.01) !== (b[2] >= 0.01)) {
        pts.push(add(a, mul(sub(b, a), (0.01 - a[2]) / (b[2] - a[2]))));
      }
      for (const pt of pts) {
        const [px, py] = project(pt);
        if (px < loX) loX = px;
        if (px > hiX) hiX = px;
        if (py < loY) loY = py;
        if (py > hiY) hiY = py;
      }
    }
  }
  const x = Math.max(0, Math.floor(loX - 5.0));
  const y = Math.max(0, Math.floor(loY - 5.0));
  const w = Math.min(1920, Math.ceil(hiX + 5.0)) - x;
  const h = Math.min(1080, Math.ceil(hiY + 5.0)) - y;
  if (w <= 0 || h <= 0) return null;
  return {
    index,
    x,
    y,
    w,
    h,
    atlas: RECTS[index],
    center: pose.center,
    right: pose.right,
    down: pose.down,
    centerMotion: sub(last.center, pose.center),
    rightMotion: sub(last.right, pose.right),
    downMotion: sub(last.down, pose.down),
    hero: index === PORTAL_TILE ? 1.0 : 0.0,
  };
}

function buildFrames(): readonly CatalogFrame[] {
  const frames: CatalogFrame[] = [];
  for (let index = 0; index < 51; index++) {
    const shutter = index < 7 || (index >= 44 && index < 49);
    const exposure = shutter ? 0.35 : 0.0;
    const start = Math.max(0.0, index - exposure * 0.5);
    const end = index + exposure * 0.5;
    const cards: CatalogCard[] = [];
    for (let i = 0; i < RECTS.length; i++) {
      const card = buildCard(i, start, end);
      if (card !== null) cards.push(card);
    }
    cards.sort((a, b) => b.center[2] - a.center[2]);
    let portalClip = "";
    if (index >= 49) {
      const pose = camPose(createCamera(index), poseWorld(PORTAL_TILE, index));
      const [rx, ry, rw, rh] = RECTS[PORTAL_TILE];
      const parts: string[] = [];
      for (let i = 0; i < 96; i++) {
        const angle = (i * Math.PI * 2.0) / 96.0;
        const p = project(
          posePoint(
            pose,
            (PORTAL[0] - rx - rw * 0.5 + 23.0 * Math.cos(angle)) / PIXELS_PER_UNIT,
            (PORTAL[1] - ry - rh * 0.5 + 23.0 * Math.sin(angle)) / PIXELS_PER_UNIT,
          ),
        );
        parts.push(`${i === 0 ? "M" : "L"}${p[0]} ${p[1]}`);
      }
      portalClip = `${parts.join(" ")}Z`;
    }
    frames.push({ cards, portalClip, shutter: shutter ? 1.0 : 0.0 });
  }
  return frames;
}

export const CATALOG_FRAMES: readonly CatalogFrame[] = buildFrames();
export const MAX_CATALOG_CARDS = CATALOG_FRAMES.reduce((max, f) => Math.max(max, f.cards.length), 0);
