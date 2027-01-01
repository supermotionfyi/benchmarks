import { PHOTO_DIMS, VIDEO_CLIPS } from "./catalog";

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const TEMPO = 1.22;
export const TOTAL_FRAMES = 5880;
export const SONG = "naruto_grief.mp3";
export const SONG_SECONDS = 195.964;
export const MUSIC_FROM_SECONDS = 6;
export const ENTER_TEXT = "They say dogs live shorter lives because they already know how to love unconditionally";
export const HEART_MORPH_AT_SECONDS = TOTAL_FRAMES / FPS - 6;
export const HEART_MORPH_SECONDS = 3;
export const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;

export type Rng = {
  float(min: number, max: number): number;
  int(min: number, max: number): number;
  range(min: number, max: number): number;
  bool(probability: number): boolean;
};

export type Vec = { x: number; y: number };

export type Window = { start: number; end: number };

export type StartPlan = Window & { kind: "start"; duration: number };

export type SinglePlan = Window & {
  kind: "single";
  photo: string;
  horizontal: boolean;
  main: Vec;
  mainScale: number;
  exitScale: number;
  mainRotate: number;
  entryRotation: number;
  exitRotation: number;
};

export type FibonacciPlan = Window & {
  kind: "fibonacci";
  photo: string;
  base: number;
  fadeIn: number;
  center: number;
  spiralOut: number;
  direction: number;
  revolutions: number;
  maxRadius: number;
};

export type PolaroidItem = { startTime: number; topLeft: Vec; rotation: number; last: { x: number; y: number; rotation: number }; exit: Vec };

export type PolaroidPlan = Window & { kind: "polaroid"; photos: string[]; total: number; layoutHeight: number; items: PolaroidItem[] };

export type SpiralHeapItem = {
  startTime: number;
  from: { x: number; y: number };
  final: Vec;
  settle: { x: number; y: number; scale: number };
  exit: { x: number; y: number; scale: number };
  spring: { mass: number; stiffness: number; damping: number };
  entryRotation: number;
  finalRotation: number;
  rotationDrift: number;
  rotationJump: number;
  rotationExit: number;
};

export type SpiralHeapPlan = Window & { kind: "spiralHeap"; photos: string[]; total: number; items: SpiralHeapItem[] };

export type ParallaxPlan = Window & { kind: "parallax"; main: string[]; bg: string[]; pause: number; enter: number; bgExtra: number };

export type VideoPlan = Window & { kind: "video"; clip: string };

export type FinalPlan = Window & { kind: "final"; duration: number };

export type ScenePlan = StartPlan | SinglePlan | FibonacciPlan | PolaroidPlan | SpiralHeapPlan | ParallaxPlan | VideoPlan | FinalPlan;

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    float: (min, max) => min + (max - min) * next(),
    int: (min, max) => Math.floor(min + (max - min + 1) * next()),
    range: (min, max) => Math.floor(min + (max - min) * next()),
    bool: (probability) => next() < probability,
  };
}

const frames = (seconds: number): number => Math.round(seconds * FPS);

const RECORDED = {
  parallax1: {
    start: 56,
    end: 639,
    main: ["163.jpg", "126.jpg", "74.jpg", "43.jpg"],
    bg: ["78.jpg", "121.jpg", "76.jpg", "56.jpg", "191.jpg", "140.jpg", "82.jpg", "99.jpg", "73.jpg", "135.jpg", "181.jpg", "147.jpg"],
  },
  single1: { start: 621, end: 999, photo: "143.jpg" },
  single2: { start: 975, end: 1353, photo: "12.jpg" },
  parallax2: {
    start: 1329,
    end: 1765,
    main: ["202.jpg", "189.jpg", "9.jpg"],
    bg: ["71.jpg", "65.jpg", "129.jpg", "172.jpg", "231.jpg", "2.jpg", "146.jpg", "213.jpg", "186.jpg"],
  },
  single3: { start: 1747, end: 2125, photo: "217.jpg" },
  polaroid: { start: 2101, end: 3196, photos: ["52.jpg", "35.jpg", "192.jpg", "44.jpg", "98.jpg", "81.jpg", "125.jpg"] },
  spiralHeap: { start: 3178, end: 4877, photos: ["75.jpg", "160.jpg", "205.jpg", "61.jpg", "93.jpg", "226.jpg", "37.jpg", "224.jpg", "63.jpg", "127.jpg"] },
  single4: { start: 4847, end: 5225, photo: "100.jpg" },
  parallax3: { start: 5201, end: 5494, main: ["166.jpg", "168.jpg"], bg: ["209.jpg", "122.jpg", "176.jpg", "169.jpg", "197.jpg", "22.jpg"] },
  fibonacci: { start: 5476, end: 5808, photo: "66.jpg" },
  final: { start: 5706, end: TOTAL_FRAMES },
};

function planStart(): StartPlan {
  const duration = TEMPO * 4;
  return { kind: "start", start: 0, end: frames(duration + 3), duration };
}

function planSingle(rec: { start: number; end: number; photo: string }, rng: Rng): SinglePlan {
  const horizontal = rng.bool(0.5);
  const main = { x: WIDTH / 2 + rng.float(-30, 30), y: HEIGHT / 2 + rng.float(-30, 30) };
  const mainScale = rng.float(1.0, 1.3);
  const exitScale = rng.float(0.7, 0.9);
  const mainRotate = rng.float(-2, 2);
  const entryRotation = rng.float(-5, 5);
  const exitRotation = rng.float(-5, 5);
  return { kind: "single", start: rec.start, end: rec.end, photo: rec.photo, horizontal, main, mainScale, exitScale, mainRotate, entryRotation, exitRotation };
}

function planFibonacci(rec: { start: number; end: number; photo: string }, rng: Rng): FibonacciPlan {
  const base = rng.range(1200, 1400);
  const fadeIn = TEMPO * rng.range(1, 2);
  const center = TEMPO * rng.range(2, 3);
  rng.bool(0.5);
  const direction = -1;
  const maxRadius = rng.float(350, 650);
  let spiralOut = 0;
  for (let candidate = 1; candidate < 20; candidate += 0.005) {
    if (frames(fadeIn + center + candidate) + frames(candidate * 0.3) === rec.end - rec.start) {
      spiralOut = candidate;
      break;
    }
  }
  const revolutions = spiralOut / (TEMPO * Math.PI);
  return { kind: "fibonacci", start: rec.start, end: rec.end, photo: rec.photo, base, fadeIn, center, spiralOut, direction, revolutions, maxRadius };
}

export const POLAROID_BORDER = 14;
export const POLAROID_CAPTION_HEIGHT = 60;
const POLAROID_MIN_DIMENSION = 450;
const POLAROID_MAX_HEIGHT = Math.max(HEIGHT * 0.8, POLAROID_MIN_DIMENSION) + POLAROID_BORDER + POLAROID_CAPTION_HEIGHT;

export function polaroidBox(photo: string): { photoWidth: number; photoHeight: number; polaroidWidth: number; polaroidHeight: number } {
  const aspect = PHOTO_DIMS[photo].width / PHOTO_DIMS[photo].height;
  const maxWidth = Math.max(WIDTH * 0.6, POLAROID_MIN_DIMENSION);
  const maxHeight = Math.max(HEIGHT * 0.8, POLAROID_MIN_DIMENSION);
  let photoWidth = maxWidth;
  let photoHeight = photoWidth / aspect;
  if (photoHeight > maxHeight) {
    photoHeight = maxHeight;
    photoWidth = photoHeight * aspect;
  }
  if (photoWidth < POLAROID_MIN_DIMENSION && photoWidth < photoHeight) {
    photoWidth = POLAROID_MIN_DIMENSION;
    photoHeight = photoWidth / aspect;
  } else if (photoHeight < POLAROID_MIN_DIMENSION && photoHeight < photoWidth) {
    photoHeight = POLAROID_MIN_DIMENSION;
    photoWidth = photoHeight * aspect;
  }
  return {
    photoWidth,
    photoHeight,
    polaroidWidth: photoWidth + POLAROID_BORDER * 2,
    polaroidHeight: photoHeight + POLAROID_BORDER + POLAROID_CAPTION_HEIGHT,
  };
}

function planPolaroid(rec: { start: number; end: number; photos: string[] }, rng: Rng): PolaroidPlan {
  const count = rec.photos.length;
  const total = (rec.end - rec.start) / FPS - 0.5 - 0.3;
  const activeWidth = WIDTH * rng.float(0.9, 1.0);
  const activeHeight = HEIGHT * rng.float(0.9, 1.0);
  const activeX0 = rng.float(0, Math.max(0, WIDTH - activeWidth));
  const activeY0 = rng.float(0, Math.max(0, HEIGHT - activeHeight));
  const layoutWidth = Math.min(WIDTH * rng.float(0.52, 0.6), HEIGHT * rng.float(0.62, 0.72));
  const layoutHeight = Math.min(HEIGHT * rng.float(0.68, 0.8), layoutWidth * rng.float(1.12, 1.24));
  const rotationMargin = Math.max(Math.max(layoutWidth, layoutHeight) * 0.15, 40);
  const safeX = layoutWidth / 2 + rotationMargin;
  const safeY = layoutHeight / 2 + rotationMargin;
  let xMin = activeX0 + safeX;
  let xMax = activeX0 + activeWidth - safeX;
  if (xMin >= xMax) {
    xMin = safeX;
    xMax = WIDTH - safeX;
  }
  if (xMin >= xMax) {
    xMin = WIDTH * 0.25;
    xMax = WIDTH * 0.75;
  }
  let yMin = activeY0 + safeY;
  let yMax = activeY0 + activeHeight - safeY;
  if (yMin >= yMax) {
    yMin = safeY;
    yMax = HEIGHT - safeY;
  }
  if (yMin >= yMax) {
    yMin = HEIGHT * 0.25;
    yMax = HEIGHT * 0.75;
  }
  const captionLimit = HEIGHT - POLAROID_MAX_HEIGHT / 2 - 40;
  yMax = Math.min(yMax, captionLimit);
  if (yMin >= yMax) yMin = captionLimit - 120;
  const minDistance = 0.4 * Math.max(layoutWidth, layoutHeight);
  const centers: Vec[] = [];
  const captions: Vec[] = [];
  const items = rec.photos.map((photo, index) => {
    const startTime = index * TEMPO * 3;
    const box = polaroidBox(photo);
    let localMinDistanceSq = minDistance * minDistance;
    let attempts = 0;
    let center: Vec | null = null;
    let caption: Vec = { x: 0, y: 0 };
    while (center === null) {
      const candidate = { x: rng.float(xMin, xMax), y: rng.float(yMin, yMax) };
      const captionCenter = {
        x: candidate.x - layoutWidth / 2 + box.polaroidWidth / 2,
        y: candidate.y - layoutHeight / 2 + box.polaroidHeight - POLAROID_CAPTION_HEIGHT / 2,
      };
      const captionsApart = captions.every((other) => Math.abs(other.y - captionCenter.y) >= 80 || Math.abs(other.x - captionCenter.x) >= 160);
      if (!captionsApart) continue;
      if (centers.every((other) => (candidate.x - other.x) ** 2 + (candidate.y - other.y) ** 2 >= localMinDistanceSq)) {
        center = candidate;
        caption = captionCenter;
        break;
      }
      attempts += 1;
      if (attempts > 48) {
        localMinDistanceSq *= 0.85;
        attempts = 0;
      }
    }
    centers.push(center);
    captions.push(caption);
    const target = { x: center.x - layoutWidth / 2, y: center.y - layoutHeight / 2 };
    const rotation = rng.float(-4, 4);
    const last = { x: target.x + rng.float(-10, 10), y: target.y + rng.float(-10, 10), rotation: rotation + rng.float(-1, 1) };
    const exit = { x: index % 2 === 0 ? -2000 : 2000, y: (index + Math.floor(index / 2)) % 2 === 0 ? -2000 : 2000 };
    return { startTime, topLeft: target, rotation, last, exit };
  });
  return { kind: "polaroid", start: rec.start, end: rec.end, photos: rec.photos, total, layoutHeight, items };
}

function planSpiralHeap(rec: { start: number; end: number; photos: string[] }, rng: Rng): SpiralHeapPlan {
  const count = rec.photos.length;
  const total = (rec.end - rec.start) / FPS - 0.5;
  const items = rec.photos.map((_, index) => {
    const theta = index * 0.5 * Math.PI;
    const radius = 60 * GOLDEN_RATIO ** (theta / Math.PI);
    const final = {
      x: Math.min(Math.max(WIDTH / 2 + radius * Math.cos(theta), 550), WIDTH - 550),
      y: Math.min(Math.max(HEIGHT / 2 + radius * Math.sin(theta), 550), HEIGHT - 550),
    };
    const startTime = index * TEMPO * 4;
    const quadrant = index % 4;
    const from =
      quadrant === 0
        ? { x: WIDTH / 2 + rng.float(-WIDTH / 2, WIDTH / 2), y: -200 }
        : quadrant === 1
          ? { x: WIDTH + 200, y: HEIGHT / 2 + rng.float(-HEIGHT / 2, HEIGHT / 2) }
          : quadrant === 2
            ? { x: WIDTH / 2 + rng.float(-WIDTH / 2, WIDTH / 2), y: HEIGHT + 200 }
            : { x: -200, y: HEIGHT / 2 + rng.float(-HEIGHT / 2, HEIGHT / 2) };
    const spring = { stiffness: rng.float(30, 45), mass: rng.float(4, 5), damping: rng.float(20, 35) };
    const settle = { x: final.x + rng.float(-10, 10), y: final.y + rng.float(-10, 10), scale: 1 + rng.float(0, 0.02) };
    const exit = { x: rng.bool(0.5) ? 2000 : -2000, y: rng.bool(0.5) ? 2000 : -2000, scale: rng.float(0.1, 0.8) };
    const entryRotation = rng.float(-20, 20);
    const finalRotation = rng.float(-5, 5);
    const rotationDrift = rng.float(-2, 2);
    const rotationJump = rng.float(-2, 2);
    const rotationExit = rng.float(30, 60);
    return { startTime, from, final, settle, exit, spring, entryRotation, finalRotation, rotationDrift, rotationJump, rotationExit };
  });
  return { kind: "spiralHeap", start: rec.start, end: rec.end, photos: rec.photos, total, items };
}

function planParallax(rec: { start: number; end: number; main: string[]; bg: string[] }, rng: Rng): ParallaxPlan {
  const pause = rng.float(0.2, 0.3);
  const enter = TEMPO * rng.float(1.5, 2.5);
  const mainTotal = rec.main.length * TEMPO * 4 - pause;
  const bgExtra = (rec.end - rec.start) / FPS - 0.3 + 0.5 - mainTotal;
  return { kind: "parallax", start: rec.start, end: rec.end, main: rec.main, bg: rec.bg, pause, enter, bgExtra };
}

function planVideo(rec: { start: number; clip: string }): VideoPlan {
  const duration = frames(VIDEO_CLIPS[rec.clip].duration);
  return { kind: "video", start: rec.start, end: rec.start + duration, clip: rec.clip };
}

function planFinal(): FinalPlan {
  const start = RECORDED.final.start;
  return { kind: "final", start, end: RECORDED.final.end, duration: 170 / FPS };
}

export function buildPlan(): ScenePlan[] {
  const rng = createRng(48);
  return [
    planStart(),
    planParallax(RECORDED.parallax1, rng),
    planSingle(RECORDED.single1, rng),
    planSingle(RECORDED.single2, rng),
    planParallax(RECORDED.parallax2, rng),
    planSingle(RECORDED.single3, rng),
    planPolaroid(RECORDED.polaroid, rng),
    planSpiralHeap(RECORDED.spiralHeap, rng),
    planSingle(RECORDED.single4, rng),
    planParallax(RECORDED.parallax3, rng),
    planFibonacci(RECORDED.fibonacci, rng),
    planFinal(),
  ];
}
