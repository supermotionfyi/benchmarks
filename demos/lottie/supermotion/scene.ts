import { diveProgress, enterProgress, exitProgress, fadeProgress } from "./anim";
import {
  BEAT,
  CAPTION,
  CHARS_PER_BEAT,
  CODE,
  CODE_LINES,
  FEATURE_CHARS_PER_BEAT,
  FEATURE_LINE,
  END,
  FPS,
  GRID,
  HOOK,
  LETTERS,
  LETTER_STEP,
  OUTRO,
  PREFIXES,
  TILE_FILES,
  TILE_POP,
  TILE_STEP,
  TYPE_START,
  WORD_NOW,
  WORD_PLAYS,
  ZOOM,
  type Token,
} from "./beat";

export const WIDTH = 1080;
export const HEIGHT = 1920;
const FRAMES_PER_BEAT = 30;
const RING_TURN_SECONDS = 8;
const RING_DEGREES_PER_SECOND = 3;
const SCENE_OVERLAP_FRAMES = 18;
const HOOK_START = 0;
const GRID_START = GRID * FRAMES_PER_BEAT - SCENE_OVERLAP_FRAMES;
const CODE_START = CODE * FRAMES_PER_BEAT - SCENE_OVERLAP_FRAMES;
const ZOOM_START = ZOOM * FRAMES_PER_BEAT;
const OUTRO_START = OUTRO * FRAMES_PER_BEAT - SCENE_OVERLAP_FRAMES;
const HOOK_END = GRID * FRAMES_PER_BEAT;
const GRID_END = CODE * FRAMES_PER_BEAT;
const CODE_END = ZOOM_START;
const ZOOM_END = OUTRO * FRAMES_PER_BEAT;
const OUTRO_END = END * FRAMES_PER_BEAT;

const BONE = "#ece8e1";
const ORANGE = "#fb6a22";
const EMBER = "#8a3712";
const SOOT = "#4a2010";
const MUTED = "#a8a39b";
const PEACH = "#ffb37a";
const SAND = "#f4d7b8";
export const RING_COLOR = EMBER;

const TILE = 220;
const COLUMN = 300;
const ROW = 255;
const GRID_TOP = 490;
const TIGER_X = 240;
const TIGER_Y = 230;
const TIGER_SIZE = 600;
const TIGER_LOOP_SECONDS = 5.1;
const PUPIL_X = 160;
const PUPIL_Y = 440;
const ZOOM_MAX = 80;
const ZOOM_TARGET_Y = 865;
const CODE_SIZE = 40;
const CODE_CHAR = CODE_SIZE * 0.6;
const CODE_X = 86 + 22;
const CODE_Y = 960;
const CODE_LINE = 64;

export const MONO = "mono";
export const DISPLAY = "display";
export const SERIF = "serif";
export type Family = typeof MONO | typeof DISPLAY | typeof SERIF;

export type Font = { readonly family: Family; readonly weight: number; readonly italic: boolean; readonly size: number };

export type TextRun = {
  readonly font: Font;
  readonly text: string;
  readonly color: string;
  readonly x: number;
  readonly y: number;
  readonly anchor: "start" | "middle";
  readonly spacing: number;
  readonly clipWidth?: number;
};

export type RectRun = { readonly x: number; readonly y: number; readonly width: number; readonly height: number; readonly color: string; readonly alpha: number };

export type Group = {
  readonly opacity: number;
  readonly px: number;
  readonly py: number;
  readonly dy: number;
  readonly scale: number;
  readonly texts: readonly TextRun[];
  readonly rects: readonly RectRun[];
};

export type Motion = { readonly opacity: number; readonly transform: string };

export type Camera = {
  readonly opacity: number;
  readonly left: number;
  readonly top: number;
  readonly size: number;
  readonly flat: boolean;
};

export type Placement = {
  readonly file: string;
  readonly x: number;
  readonly top: (frame: number) => number;
  readonly size: number;
  readonly startFrame: number;
  readonly durationInFrames: number;
  readonly frozen: boolean;
  readonly motion: (frame: number) => Motion;
};

export type CameraPlacement = {
  readonly file: string;
  readonly startFrame: number;
  readonly durationInFrames: number;
  readonly frozen: true;
  readonly camera: (frame: number) => Camera;
};

type EnterExit = { readonly opacity: number; readonly dy: number; readonly scale: number } | null;

const ANTON_UNITS = 2048;
const ANTON_ADVANCE: Readonly<Record<string, number>> = {
  " ": 480,
  ".": 468,
  A: 994,
  C: 971,
  E: 843,
  F: 817,
  I: 464,
  L: 814,
  N: 1020,
  O: 996,
  P: 967,
  R: 976,
  S: 945,
  T: 810,
  V: 961,
  W: 1458,
  Y: 914,
};
const SERIF_UNITS = 1000;
const SERIF_ADVANCE: Readonly<Record<string, number>> = {
  " ": 170,
  ".": 219,
  A: 457,
  E: 454,
  F: 411,
  L: 414,
  a: 474,
  c: 351,
  d: 474,
  e: 348,
  f: 273,
  i: 288,
  l: 240,
  m: 745,
  n: 521,
  o: 414,
  r: 368,
  s: 302,
  t: 272,
  u: 508,
};
const MONO_UNITS = 1000;
const MONO_ADVANCE = 600;
const TRAIL_VISIBLE_SHARE = 0.55;

function advance(font: Font, ch: string): number {
  if (font.family === MONO) return (font.size * MONO_ADVANCE) / MONO_UNITS;
  const table = font.family === DISPLAY ? ANTON_ADVANCE : SERIF_ADVANCE;
  const units = font.family === DISPLAY ? ANTON_UNITS : SERIF_UNITS;
  return (font.size * (table[ch] ?? 0)) / units;
}

function textWidth(font: Font, text: string): number {
  let total = 0;
  for (const ch of text) total += Math.floor(advance(font, ch));
  return total;
}

export function runWidth(run: TextRun): number {
  let total = 0;
  for (const ch of run.text) total += advance(run.font, ch);
  return total + run.spacing * Math.max(0, Array.from(run.text).length - 1);
}

function enterExit(t: number, at: number, out: number): EnterExit {
  const enter = enterProgress(t - at * BEAT);
  const exit = out === Infinity ? 0 : exitProgress(t - out * BEAT);
  const opacity = fadeProgress(t - at * BEAT) * (1 - exit);
  if (opacity <= 0) return null;
  return { opacity, dy: (1 - enter) * 60 - exit * 60, scale: 0.92 + 0.08 * enter };
}

function group(motion: EnterExit, px: number, py: number, texts: readonly TextRun[], rects: readonly RectRun[] = []): Group | null {
  if (motion === null) return null;
  return { opacity: motion.opacity, px, py, dy: motion.dy, scale: motion.scale, texts, rects };
}

function transform(motion: EnterExit, px: number, py: number): string {
  const dy = motion === null ? 0 : motion.dy;
  const scale = motion === null ? 1 : motion.scale;
  return `translate(${px}px, ${py + dy}px) scale(${scale}) translate(${-px}px, ${-py}px)`;
}

function text(font: Font, value: string, color: string, x: number, y: number, anchor: "start" | "middle", spacing = 0, clipWidth?: number): TextRun {
  return { font, text: value, color, x, y, anchor, spacing, clipWidth };
}

function tokenColor(token: Token): string {
  switch (token) {
    case "punct":
      return MUTED;
    case "method":
    case "key":
      return ORANGE;
    case "str":
      return PEACH;
    case "type":
      return SAND;
    default:
      return BONE;
  }
}

function wordmark(x: number, y: number, size: number, appear: number): TextRun[] {
  const font: Font = { family: SERIF, weight: 400, italic: true, size };
  const word = textWidth(font, "fframes");
  const f = textWidth(font, "f");
  const step = f * 0.62;
  const x0 = x - (word + step) / 2 + step;
  const trail: readonly (readonly [number, string])[] = [
    [3, SOOT],
    [2, EMBER],
    [1, ORANGE],
  ];
  const clipWidth = TRAIL_VISIBLE_SHARE * advance(font, "f");
  return [
    ...trail.map(([k, color]) => text(font, "f", color, x0 - k * step * appear, y, "start", 0, clipWidth)),
    text(font, "fframes", BONE, x0, y, "start"),
  ];
}

function codeBlock(typed: number, beat: number): { texts: TextRun[]; cursor: RectRun | null } {
  const font: Font = { family: MONO, weight: 500, italic: false, size: CODE_SIZE };
  const texts: TextRun[] = [];
  let left = typed;
  let cursor: RectRun | null = null;
  CODE_LINES.forEach((line, row) => {
    const y = CODE_Y + row * CODE_LINE;
    const first = line[0];
    const indent = first === undefined ? 0 : first[0].length - first[0].trimStart().length;
    let chars = 0;
    line.forEach(([raw, token], column) => {
      const value = column === 0 ? raw.trimStart() : raw;
      if (value.length === 0 || left === 0) return;
      const shown = value.slice(0, Math.min(left, value.length));
      left -= shown.length;
      texts.push(text(font, shown, tokenColor(token), CODE_X + (indent + chars) * CODE_CHAR, y, "start"));
      chars += shown.length;
    });
    if (chars > 0) {
      cursor = {
        x: CODE_X + (indent + chars) * CODE_CHAR + 2,
        y: y - CODE_SIZE * 0.8,
        width: CODE_CHAR * 0.9,
        height: CODE_SIZE,
        color: ORANGE,
        alpha: beat % 1 < 0.5 ? 1 : 0,
      };
    }
  });
  return { texts, cursor };
}

export function textGroups(frame: number): Group[] {
  const t = frame / FPS;
  const groups: Group[] = [];
  const add = (value: Group | null): void => {
    if (value !== null) groups.push(value);
  };
  const display = (size: number): Font => ({ family: DISPLAY, weight: 400, italic: false, size });
  const mono = (size: number, weight: number): Font => ({ family: MONO, weight, italic: false, size });
  const serif = (size: number): Font => ({ family: SERIF, weight: 400, italic: true, size });

  if (frame >= HOOK_START && frame < HOOK_END) {
    const out = GRID - 0.5;
    add(group(enterExit(t, HOOK - 1, out), 540, 300, wordmark(540, 330, 96, 1)));
    const words = display(170);
    const now = textWidth(words, "NOW") - 2 * 3;
    const plays = textWidth(words, "PLAYS") - 2 * 5;
    const left = 540 - (now + 40 + plays) / 2;
    add(group(enterExit(t, WORD_NOW, out), left + now / 2, 520, [text(words, "NOW", BONE, left, 580, "start", -2)]));
    add(group(enterExit(t, WORD_PLAYS, out), left + now + 40 + plays / 2, 520, [text(words, "PLAYS", BONE, left + now + 40, 580, "start", -2)]));
    const letters = display(300);
    const total = textWidth(letters, "LOTTIE");
    "LOTTIE".split("").forEach((letter, i) => {
      const x = 540 - total / 2 + textWidth(letters, PREFIXES[i]);
      add(group(enterExit(t, LETTERS + i * LETTER_STEP, out), x, 760, [text(letters, letter, ORANGE, x, 860, "start")]));
    });
  }

  if (frame >= GRID_START && frame < GRID_END) {
    const out = CODE - 0.5;
    add(group(enterExit(t, GRID - 0.4, out), 540, 300, [text(display(130), "ANY LOTTIE FILE", BONE, 540, 340, "middle", -2)]));
    add(group(enterExit(t, GRID + 0.3, out), 540, 400, [text(serif(56), "from After Effects or LottieFiles", MUTED, 540, 420, "middle")]));
  }

  if (frame >= CODE_START && frame < CODE_END) {
    const out = ZOOM - 0.5;
    const beat = frame / FRAMES_PER_BEAT - CODE;
    const typed = Math.floor(Math.max(0, (beat - (TYPE_START - CODE)) * CHARS_PER_BEAT));
    const block = codeBlock(typed, beat);
    add(group(enterExit(t, CODE, out), 540, 1050, block.texts, block.cursor === null ? [] : [block.cursor]));
    add(group(enterExit(t, CAPTION, out), 540, 1410, [text(serif(96), "one call.", BONE, CODE_X, 1440, "start")]));
  }

  if (frame >= ZOOM_START && frame < ZOOM_END) {
    add(group(enterExit(t, ZOOM + 0.5, OUTRO - 0.8), 540, 1350, [text(display(260), "VECTOR.", BONE, 540, 1450, "middle", -3)]));
  }

  if (frame >= OUTRO_START) {
    const stay = Infinity;
    const beat = frame / FRAMES_PER_BEAT - OUTRO;
    const fan = enterProgress(t - (OUTRO - 0.5) * BEAT);
    add(group(enterExit(t, OUTRO - 0.5, stay), 540, 740, wordmark(540, 800, 200, fan)));
    const typed = Math.floor(Math.max(0, (beat - 1) * FEATURE_CHARS_PER_BEAT));
    const feature = FEATURE_LINE.slice(0, Math.min(typed, FEATURE_LINE.length));
    add(
      group(enterExit(t, OUTRO + 0.75, stay), 540, 950, [
        text(mono(30, 600), "NEW: LOTTIE FILES", ORANGE, 540, 930, "middle", 6),
        text(mono(42, 500), feature, BONE, 540, 1010, "middle"),
      ]),
    );
    add(
      group(enterExit(t, OUTRO + 3.0, stay), 540, 1200, [
        text(serif(92), "fframes.studio", BONE, 540, 1220, "middle"),
        text(mono(30, 500), "github.com/dmtrkovalenko/fframes", MUTED, 540, 1290, "middle"),
      ]),
    );
    add(group(enterExit(t, OUTRO + 3.5, stay), 540, 1460, [text(mono(28, 500), "Emoji: Noto Animated Emoji, CC BY 4.0", MUTED, 540, 1470, "middle")]));
  }
  return groups;
}

function placed(motion: EnterExit, px: number, py: number): Motion {
  return { opacity: motion === null ? 0 : motion.opacity, transform: transform(motion, px, py) };
}

const TILES: readonly Placement[] = TILE_FILES.map((file, i) => {
  const at = TILE_POP + i * TILE_STEP;
  const startFrame = at * FRAMES_PER_BEAT;
  const x = 540 + ((i % 3) - 1) * COLUMN - TILE / 2;
  const top = (frame: number): number => {
    const beat = frame / FRAMES_PER_BEAT - GRID;
    return GRID_TOP + Math.floor(i / 3) * ROW + Math.sin((beat * BEAT * Math.PI * 2) / 6 + i * 1.7) * 8;
  };
  return {
    file,
    x,
    top,
    size: TILE,
    startFrame,
    durationInFrames: GRID_END - startFrame,
    frozen: false,
    motion: (frame) => placed(enterExit(frame / FPS, at, CODE - 0.5), x + TILE / 2, top(frame) + TILE / 2),
  };
});

const TIGER_START_FRAME = (ZOOM - TIGER_LOOP_SECONDS / BEAT) * FRAMES_PER_BEAT;

const CANVAS_MAX_SIDE = 32767;

export const TIGER_CAMERA: CameraPlacement = (() => {
  const base = TIGER_SIZE / 1024;
  const pupilX = TIGER_X + PUPIL_X * base;
  const pupilY = TIGER_Y + PUPIL_Y * base;
  return {
    file: "tiger.json",
    startFrame: ZOOM_START,
    durationInFrames: ZOOM_END - ZOOM_START,
    frozen: true,
    camera: (frame) => {
      const t = frame / FPS;
      const dive = diveProgress(t - ZOOM * BEAT, (OUTRO - ZOOM) * BEAT);
      const zoom = Math.pow(ZOOM_MAX, dive);
      const targetX = 540 + (pupilX - 540) * (1 - dive);
      const targetY = ZOOM_TARGET_Y + (pupilY - ZOOM_TARGET_Y) * (1 - dive);
      const size = TIGER_SIZE * zoom;
      return {
        opacity: 1 - fadeProgress(t - (OUTRO - 0.4) * BEAT),
        left: targetX - (pupilX - TIGER_X) * zoom,
        top: targetY - (pupilY - TIGER_Y) * zoom,
        size,
        flat: size > CANVAS_MAX_SIDE,
      };
    },
  };
})();

export const PUPIL_COLOR = "#313130";

export const PLACEMENTS: readonly Placement[] = [
  {
    file: "party.json",
    x: 290,
    top: () => 930,
    size: 520,
    startFrame: 0,
    durationInFrames: HOOK_END,
    frozen: false,
    motion: (frame) => placed(enterExit(frame / FPS, HOOK - 1, GRID - 0.5), 550, 1190),
  },
  ...TILES,
  {
    file: "tiger.json",
    x: TIGER_X,
    top: () => TIGER_Y,
    size: TIGER_SIZE,
    startFrame: TIGER_START_FRAME,
    durationInFrames: CODE_END - TIGER_START_FRAME,
    frozen: false,
    motion: (frame) => placed(enterExit(frame / FPS, CODE - 0.4, Infinity), TIGER_X + TIGER_SIZE / 2, TIGER_Y + TIGER_SIZE / 2),
  },
  {
    file: "star_struck.json",
    x: 400,
    top: () => 250,
    size: 280,
    startFrame: OUTRO * FRAMES_PER_BEAT,
    durationInFrames: OUTRO_END - OUTRO * FRAMES_PER_BEAT,
    frozen: false,
    motion: (frame) => placed(enterExit(frame / FPS, OUTRO + 0.2, Infinity), 540, 390),
  },
  {
    file: "sparkles.json",
    x: 820,
    top: () => 520,
    size: 150,
    startFrame: (OUTRO + 0.5) * FRAMES_PER_BEAT,
    durationInFrames: OUTRO_END - (OUTRO + 0.5) * FRAMES_PER_BEAT,
    frozen: false,
    motion: (frame) => placed(enterExit(frame / FPS, OUTRO + 0.6, Infinity), 895, 595),
  },
];

export function bgRings(frame: number): { readonly turn: number; readonly phase: number } {
  const beat = frame / FRAMES_PER_BEAT;
  return {
    turn: (beat * BEAT * RING_DEGREES_PER_SECOND * Math.PI) / 180,
    phase: (beat * BEAT * Math.PI * 2) / RING_TURN_SECONDS,
  };
}
