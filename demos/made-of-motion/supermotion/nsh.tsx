import { computed, mount, signal, View } from "nsh";
import {
  AbsoluteFill,
  Audio,
  cancelRender,
  Composition,
  continueRender,
  delayRender,
  loadFontFile,
  readGzipText,
  RuntimeShader,
  useCurrentFrame,
} from "supermotion";

import {
  bezier,
  buildChoreography,
  EASE_IN,
  EASE_IN_OUT,
  EASE_LINEAR,
  EASE_OUT,
  evalTimeline,
  heroObject,
  remEuclid,
  type Impact,
  type Keyframe,
  type LetterPose,
  type ObjectPose,
} from "./choreography";
import { HAND, LETTERS, OPENING_TYPE_PATH, PIGMENTS, QUESTION, SHOTS, STAR, type ShotEntry } from "./data";
import {
  HAND_SKSL,
  IMPACT_SKSL,
  OBJECT_SKSL,
  PAPER_SKSL,
  PERFORMANCE_SKSL,
  PRINT_SKSL,
  SIGNAL_SKSL,
  SVG_LAYER_SKSL,
  THERMAL_CUT_SKSL,
} from "./shaders";

const W = 1440;
const H = 1080;
const FPS = 24;
const TOTAL_FRAMES = 489;

const INK_FILES = [
  "assets/000.paths.gz",
  "assets/100.paths.gz",
  "assets/200.paths.gz",
  "assets/300.paths.gz",
  "assets/400.paths.gz",
] as const;

type InkArchive = {
  readonly frames: string[];
  readonly letterMarks: string[][];
};

const CHOREO = buildChoreography();
const OBJECT_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const IMPACT_SLOTS = [0, 1] as const;

let cachedInk: InkArchive | null = null;
let loadingInk: Promise<InkArchive> | null = null;

async function loadInkArchive(): Promise<InkArchive> {
  if (cachedInk !== null) return cachedInk;
  if (loadingInk !== null) return loadingInk;
  loadingInk = (async () => {
    const frameBuf: string[][] = Array.from({ length: TOTAL_FRAMES }, () => []);
    const markBuf: string[][][] = Array.from({ length: TOTAL_FRAMES }, () => [[], [], [], []]);
    for (let p = 0; p < INK_FILES.length; p++) {
      const text = await readGzipText(INK_FILES[p]);
      let pos = 0;
      const len = text.length;
      while (pos < len) {
        let end = text.indexOf("\n", pos);
        if (end === -1) end = len;
        let lineEnd = end;
        if (lineEnd > pos && text.charCodeAt(lineEnd - 1) === 13) lineEnd--;
        if (lineEnd > pos && text.charCodeAt(pos) !== 35) {
          const b1 = text.indexOf("|", pos);
          if (b1 !== -1 && b1 < lineEnd) {
            const b2 = text.indexOf("|", b1 + 1);
            if (b2 !== -1 && b2 < lineEnd) {
              const b3 = text.indexOf("|", b2 + 1);
              if (b3 !== -1 && b3 < lineEnd) {
                const index = Number(text.slice(pos, b1));
                const pigment = Number(text.slice(b1 + 1, b2));
                const opacity = text.slice(b2 + 1, b3);
                const color = PIGMENTS[pigment];
                if (Number.isInteger(index) && index >= 0 && index < TOTAL_FRAMES && color !== undefined) {
                  const d = text.slice(b3 + 1, lineEnd);
                  const el = `<path d="${d}" fill="${color}" fill-rule="evenodd" opacity="${opacity}"/>`;
                  if (pigment >= 6 && pigment < 10) {
                    markBuf[index][pigment - 6].push(el);
                  } else {
                    frameBuf[index].push(el);
                  }
                }
              }
            }
          }
        }
        pos = end + 1;
      }
    }
    const archive: InkArchive = {
      frames: frameBuf.map((a) => a.join("")),
      letterMarks: markBuf.map((m) => m.map((a) => a.join(""))),
    };
    cachedInk = archive;
    return archive;
  })();
  return loadingInk;
}

function shotForFrame(g: number): { shot: ShotEntry; local: number } {
  const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, g));
  for (let i = 0; i < SHOTS.length; i++) {
    const shot = SHOTS[i];
    if (clamped >= shot.start && clamped < shot.end) {
      return { shot, local: clamped - shot.start };
    }
  }
  const last = SHOTS[SHOTS.length - 1];
  return { shot: last, local: clamped - last.start };
}

function prefix(count: number): string {
  if (count <= 0) return "";
  let seen = 0;
  for (let i = 0; i < QUESTION.length; i++) {
    if (QUESTION.charCodeAt(i) === 32) {
      seen++;
      if (seen === count) return QUESTION.slice(0, i);
    }
  }
  return QUESTION;
}

function dxAttr(len: number, tracking: number, firstDx: number = 0): string {
  if (len <= 0) return "";
  const out: number[] = [firstDx];
  for (let i = 1; i < len; i++) out.push(tracking);
  return out.join(" ");
}

function labelSvg(
  copy: string,
  x: number,
  y: number,
  size: number,
  color: string,
  center: boolean,
  inter: string,
): string {
  const anchor = center ? "middle" : "start";
  return `<text x="${x}" y="${y}" dx="${dxAttr(copy.length, -1.25)}" font-family="${inter}" font-weight="700" font-size="${size}" fill="${color}" text-anchor="${anchor}">${copy}</text>`;
}

function dustSvg(globalIndex: number, light: boolean): string {
  const t = globalIndex / FPS;
  const fill = light ? "#ded7c9" : "#2c2825";
  let out = "";
  for (let i = 0; i < 10; i++) {
    const x = 135 + remEuclid(i * 431 + t * (11 + i), 1170);
    const y = 110 + remEuclid(i * 197 - t * (5 + i * 2), 860);
    const r = i % 3 === 0 ? 1.7 : 0.8;
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="0.32"/>`;
  }
  return out;
}

const OPENING_PAN: readonly Keyframe[] = [
  { start: 0.208333, end: 0.25, from: 421, to: 366, ease: EASE_LINEAR },
  { start: 0.25, end: 0.291667, from: 366, to: -125, ease: EASE_LINEAR },
  { start: 0.291667, end: 0.375, from: -125, to: -176, ease: EASE_OUT },
  { start: 0.375, end: 0.416667, from: -176, to: -500, ease: EASE_LINEAR },
  { start: 0.416667, end: 0.458333, from: -500, to: -705, ease: EASE_OUT },
  { start: 0.458333, end: 0.5, from: -705, to: -722, ease: EASE_OUT },
];

const QUESTION_INK_TX: readonly Keyframe[] = [
  { start: 1.125, end: 1.291667, from: 0, to: 206.125, ease: EASE_IN_OUT },
  { start: 1.458333, end: 1.541667, from: 206.125, to: 0, ease: EASE_IN },
];

const QUESTION_INK_TY: readonly Keyframe[] = [
  { start: 1.125, end: 1.291667, from: 0, to: -3, ease: EASE_IN_OUT },
  { start: 1.458333, end: 1.541667, from: -3, to: 0, ease: EASE_IN },
];

const QUESTION_INK_SX: readonly Keyframe[] = [
  { start: 1.125, end: 1.291667, from: 1, to: 0.875, ease: EASE_IN_OUT },
  { start: 1.458333, end: 1.541667, from: 0.875, to: 1, ease: EASE_IN },
];

const SIGNAL_OBJECTS_OPACITY: readonly Keyframe[] = [
  { start: 1.25, end: 1.375, from: 1, to: 0, ease: EASE_IN },
];

const THERMAL_OBJECTS_OPACITY: readonly Keyframe[] = [
  { start: 0, end: 0.125, from: 0, to: 0.94, ease: EASE_OUT },
];

const HAND_SECOND_LINE_OPACITY: readonly Keyframe[] = [
  { start: 0.416667, end: 0.625, from: 0, to: 1, ease: EASE_OUT },
];

const HERO_HEAD_X: readonly Keyframe[] = [
  { start: 0, end: 0.166667, from: 48, to: 0, ease: bezier(0.12, 1, 0.25, 1) },
];

const HERO_HEAD_Y: readonly Keyframe[] = [
  { start: 0, end: 0.166667, from: 18, to: 0, ease: bezier(0.12, 1, 0.25, 1) },
];

const HERO_CURSOR_W: readonly Keyframe[] = [
  { start: 0, end: 0.125, from: 76, to: 6, ease: EASE_OUT },
];

const HERO_SUB_Y: readonly Keyframe[] = [
  { start: 0.041667, end: 0.25, from: 24, to: 0, ease: bezier(0.16, 1, 0.3, 1) },
];

const HERO_SUB_OPACITY: readonly Keyframe[] = [
  { start: 0.041667, end: 0.166667, from: 0, to: 1, ease: EASE_OUT },
];

const SIG_ORBIT_OPACITY: readonly Keyframe[] = [
  { start: 2.625, end: 2.666667, from: 1, to: 0, ease: EASE_OUT },
];

const SIG_WORDMARK_OPACITY: readonly Keyframe[] = [
  { start: 2.625, end: 2.666667, from: 0, to: 1, ease: EASE_OUT },
];

const SIG_WORDMARK_SCALE: readonly Keyframe[] = [
  { start: 2.666667, end: 2.833333, from: 2.8, to: 1, ease: bezier(0.12, 0.92, 0.2, 1) },
];

const SIG_TAG_OPACITY: readonly Keyframe[] = [
  { start: 2.833333, end: 3.083333, from: 0, to: 1, ease: EASE_OUT },
];

const SIG_TAG_Y: readonly Keyframe[] = [
  { start: 2.833333, end: 3.083333, from: 12, to: 0, ease: EASE_OUT },
];

const SIG_BLACK_INK_OPACITY: readonly Keyframe[] = [
  { start: 2.541667, end: 2.708333, from: 1, to: 0, ease: EASE_OUT },
];

const SIG_MARK_SCALE: readonly Keyframe[] = [
  { start: 2.541667, end: 2.666667, from: 1, to: 2.8, ease: EASE_IN },
];

const SIG_CAM_SCALE: readonly Keyframe[] = [
  { start: 2.666667, end: 2.833333, from: 1, to: 1 / 2.8, ease: bezier(0.12, 0.92, 0.2, 1) },
];

function openingSvg(n: number, inter: string): string {
  if (n === 0) return "";
  if (n >= 18) {
    const count = Math.min(4 + Math.floor(((n - 13) * 8) / 32), 12);
    const copy = prefix(count);
    let selection = "";
    if (n === 18 || n === 19 || n === 20 || n === 22) {
      const right = n === 22 ? 669.4 : 565.53;
      const opacity = n === 18 ? 0.4 : n === 22 ? 0.78 : 0.58;
      selection = `<g opacity="${opacity}"><path d="M82 444 H${right} M82 628 H${right}" stroke="#553424" stroke-width="2.3" stroke-dasharray="6 7" fill="none"/><path d="M72 444 H92 M82 444 V628 M72 628 H92 M${right - 10} 444 H${right + 10} M${right} 444 V628 M${right - 10} 628 H${right + 10}" stroke="#38241b" stroke-width="6" fill="none"/></g>`;
    }
    return selection + labelSvg(copy, 106.25, 554, 54, "#171611", false, inter);
  }
  if (n >= 14) {
    let streaks: string;
    let cursor: string;
    let blur: number;
    if (n === 14) {
      streaks =
        "M220 548 L223 516 L240 526 L230 536 L250 550 M281 528 L301 543 M330 526 L344 516 L335 541 M374 523 L365 541 M409 528 L427 544 M465 526 L454 544 M501 529 L511 545 M538 529 L551 543 M578 537 H777 M830 542 L853 530 M881 540 L899 523";
      cursor = "M0 0";
      blur = 5;
    } else if (n === 15) {
      streaks =
        "M144 517 V540 H175 M212 540 H257 M286 540 H302 M329 540 H342 M377 540 H389 M408 540 H430 M500 540 H507 M549 540 H647 M709 540 L723 520 L739 540 H759";
      cursor = "M1100 448 H1115 M1107 490 V519 M1107 563 V586";
      blur = 4;
    } else if (n === 16) {
      streaks =
        "M178 539 H218 M292 539 H303 M325 539 H394 M513 539 H557 M577 539 H587 M628 539 H638 M681 539 H691 M710 539 H733";
      cursor = "M905 470 V508 M905 551 V581";
      blur = 2.5;
    } else {
      streaks =
        "M114 539 H122 M143 539 H161 M221 539 H250 M276 539 H292 M320 539 H350 M377 539 H419 M454 539 H472 M491 539 H528 M571 539 H593 M641 539 H659 M686 539 H704";
      cursor = "M793 431 H825 M809 472 V494 M809 550 V590";
      blur = 4;
    }
    return `<defs><filter id="opening-focus" x="-20%" y="-100%" width="140%" height="300%"><feGaussianBlur stdDeviation="${blur}"/></filter></defs><g filter="url(#opening-focus)" opacity="0.82"><path d="${streaks}" fill="none" stroke="#211914" stroke-width="13" stroke-linecap="round"/><path d="${cursor}" fill="none" stroke="#38241b" stroke-width="12"/></g>`;
  }

  const count = n <= 4 ? 1 : n <= 7 ? 2 : n <= 12 ? 3 : 4;
  const copy = prefix(count);
  const flash =
    n === 1
      ? `<rect width="1440" height="1080" fill="#ce101c"/>`
      : n === 2
        ? `<rect width="1440" height="1080" fill="#e8b900"/>`
        : "";
  const rulers =
    n === 2
      ? `<path d="M0 108 H1440 M0 957 H1440" fill="none" stroke="#654020" stroke-width="8" stroke-dasharray="44 44"/>`
      : n >= 3
        ? `<path d="M0 444 H1440 M0 620 H1440" fill="none" stroke="#633b25" stroke-width="4" stroke-dasharray="44 44" stroke-dashoffset="${n * 3}" opacity="0.86"/>`
        : "";
  if (n === 13) {
    return `${rulers}<path d="${OPENING_TYPE_PATH}" fill="#211914"/>`;
  }
  const cursor =
    n === 8
      ? `<rect x="506" y="369" width="934" height="257" fill="#191716"/>`
      : n === 9
        ? `<rect x="890" y="369" width="456" height="257" fill="#191716"/>`
        : n === 10
          ? `<rect x="1252" y="369" width="9" height="257" fill="#38241b"/>`
          : "";
  const panX = evalTimeline(n / FPS, OPENING_PAN);
  const ty = n === 1 ? 1130 : 620;
  const sy = n === 1 ? 30 : 6.5;
  return `${flash}${rulers}<g transform="translate(${panX} 0)"><g transform="translate(0 ${ty}) scale(6 ${sy})">${labelSvg(copy, 0, 0, 54, "#211914", false, inter)}</g></g>${cursor}`;
}

function inkAllSvg(ink: InkArchive | null, globalIndex: number): string {
  if (!ink) return "";
  const base = ink.frames[globalIndex] ?? "";
  const marks = ink.letterMarks[globalIndex];
  if (!marks) return base;
  return base + marks[0] + marks[1] + marks[2] + marks[3];
}

function inkQuestionSvg(ink: InkArchive | null, globalIndex: number, local: number): string {
  const inner = inkAllSvg(ink, globalIndex);
  if (!inner) return "";
  const t = local / FPS;
  const tx = evalTimeline(t, QUESTION_INK_TX);
  const ty = evalTimeline(t, QUESTION_INK_TY);
  const sx = evalTimeline(t, QUESTION_INK_SX);
  return `<g transform="translate(${tx} ${ty}) scale(${sx} 1)">${inner}</g>`;
}

function heroTypeBlockSvg(
  local: number,
  card: "code" | "motion" | "feeling",
  titleOpacity: number,
  inter: string,
  serif: string,
  mono: string,
): string {
  if (titleOpacity <= 0) return "";
  const t = local / FPS;
  const copy = card === "code" ? "code." : card === "motion" ? "motion." : "feeling.";
  const cursorX = card === "code" ? 1120 : card === "motion" ? 1256 : 1246;
  const hx = evalTimeline(t, HERO_HEAD_X);
  const hy = evalTimeline(t, HERO_HEAD_Y);
  const cw = evalTimeline(t, HERO_CURSOR_W);
  const sy = evalTimeline(t, HERO_SUB_Y);
  const so = evalTimeline(t, HERO_SUB_OPACITY);
  let sub: string;
  if (card === "feeling") {
    sub = `<text x="807" y="617" font-family="${serif}" font-style="italic" font-size="35" fill="#d4cabb">every frame matters.</text><path d="M811 653 C905 641 970 662 1045 647" fill="none" stroke="#ed3d27" stroke-width="2"/>`;
  } else if (card === "code") {
    sub = `<text x="807" y="611" font-family="${mono}" font-size="23" fill="#bce788">Rust + SVG</text>`;
  } else {
    sub = `<text x="807" y="611" font-family="${mono}" font-size="23" fill="#c0a1ef">timeline!</text>`;
  }
  return `<g opacity="${titleOpacity}"><g transform="translate(${hx} ${hy})">${labelSvg(copy, 800, 559, 112, "#f4efe4", false, inter)}<rect x="${cursorX}" y="477" height="86" fill="#ed3d27" width="${cw}"/></g><g transform="translate(0 ${sy})" opacity="${so}">${sub}</g></g>`;
}

function signatureSvg(
  ink: InkArchive | null,
  globalIndex: number,
  local: number,
  poses: readonly LetterPose[],
  serif: string,
  mono: string,
): string {
  const t = local / FPS;
  const n = Math.min(globalIndex, 488);
  const source = LETTERS[Math.min(Math.max(0, n - 413), LETTERS.length - 1)];
  const markScale = evalTimeline(t, SIG_MARK_SCALE);
  const camScale = evalTimeline(t, SIG_CAM_SCALE);
  const blackOpacity = evalTimeline(t, SIG_BLACK_INK_OPACITY);
  let marksXml = "";
  if (ink) {
    const frameMarks = ink.letterMarks[n];
    for (let i = 0; i < 7; i++) {
      const shape = frameMarks[i % 4];
      if (!shape) continue;
      const [sx, sy] = source[i % 4];
      const [x, y] = poses[i].position;
      marksXml += `<g transform="translate(${x} ${y})"><g transform="scale(${markScale})"><g transform="translate(${-sx} ${-sy})">${shape}</g></g></g>`;
    }
  }
  const blackInk = ink && ink.frames[n] ? `<g opacity="${blackOpacity}">${ink.frames[n]}</g>` : "";
  const sigInk = `${blackInk}<g transform="translate(720 540)"><g transform="scale(${camScale})"><g transform="translate(-720 -540)">${marksXml}</g></g></g>`;

  const chars = ["f", "f", "r", "a", "m", "e", "s"];
  let orbitXml = "";
  const orbitOpacity = evalTimeline(t, SIG_ORBIT_OPACITY);
  if (orbitOpacity > 0) {
    for (let i = 0; i < 7; i++) {
      const p = poses[i];
      orbitXml += `<g transform="translate(${p.position[0]} ${p.position[1]}) rotate(${p.angle}) scale(${p.scale})"><text x="0" y="0" text-anchor="middle" font-family="${serif}" font-style="italic" font-size="54" fill="#35221b" stroke="#35221b" stroke-width="0.35">${chars[i]}</text></g>`;
    }
    orbitXml = `<g opacity="${orbitOpacity}">${orbitXml}</g>`;
  }

  const wmOpacity = evalTimeline(t, SIG_WORDMARK_OPACITY);
  let wmXml = "";
  if (wmOpacity > 0) {
    const wmScale = evalTimeline(t, SIG_WORDMARK_SCALE);
    const tagOpacity = evalTimeline(t, SIG_TAG_OPACITY);
    const tagY = evalTimeline(t, SIG_TAG_Y);
    wmXml = `<g opacity="${wmOpacity}"><g transform="translate(720 540)"><g transform="scale(${wmScale})"><text x="0" y="39" dx="${dxAttr(7, -5)}" text-anchor="middle" font-family="${serif}" font-style="italic" font-size="194" fill="#24201b">fframes</text></g></g><g opacity="${tagOpacity}" transform="translate(0 ${tagY})"><text x="720" y="643" dx="${dxAttr(23, 1)}" text-anchor="middle" font-family="${mono}" font-size="19" fill="#4b4136">video, written in code.</text><circle cx="720" cy="703" r="4.5" fill="#eb6c35"/></g></g>`;
  }

  return sigInk + orbitXml + wmXml;
}

function wrapSvg(body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1080" viewBox="0 0 1440 1080">${body}</svg>`;
}

const EMPTY_SVG = wrapSvg("");
const FALLBACK_OBJECT: ObjectPose = {
  icon: 0,
  center: [0, 0, 1250],
  right: [1, 0, 0],
  down: [0, 1, 0],
  size: 1,
  stretch: [1, 1],
  heat: 0,
  soot: 0,
  pixels: 32,
  angles: [0, 0, 0],
  bounds: [0, 0, 1, 1],
};
const FALLBACK_HIT: { impact: Impact; age: number } = {
  impact: { at: 0, position: [170, 170], direction: [1, 0], icon: 0, approach: [0, 0] },
  age: 0,
};

function SvgLayer(props: { svg: () => string | null }) {
  const active = computed(() => props.svg() !== null);
  return (
    <>
      {() =>
        active() ? (
          <RuntimeShader
            source={SVG_LAYER_SKSL}
            width={W}
            height={H}
            images={() => ({
              uLayer: {
                svg: props.svg() ?? EMPTY_SVG,
                width: W,
                height: H,
                coords: "pixels" as const,
                filter: "nearest" as const,
                tile: "clamp" as const,
              },
            })}
            style={{ position: "absolute", left: 0, top: 0 }}
          />
        ) : null
      }
    </>
  );
}

function ObjectSlot(props: { pose: () => ObjectPose | null }) {
  const active = computed(() => {
    const o = props.pose();
    return o !== null && o.bounds[2] > 0 && o.bounds[3] > 0;
  });
  const safe = (): ObjectPose => {
    const o = props.pose();
    return o !== null && o.bounds[2] > 0 && o.bounds[3] > 0 ? o : FALLBACK_OBJECT;
  };
  return (
    <>
      {() =>
        active() ? (
          <RuntimeShader
            source={OBJECT_SKSL}
            width={safe().bounds[2]}
            height={safe().bounds[3]}
            uniforms={() => {
              const o = safe();
              return {
                uOrigin: [o.bounds[0], o.bounds[1]],
                uCenter: o.center,
                uRight: o.right,
                uDown: o.down,
                uSize: o.size,
                uStretch: o.stretch,
                uCell: [(o.icon % 4) * 64, Math.floor(o.icon / 4) * 64],
                uHeat: o.heat,
                uSoot: o.soot,
                uPixels: o.pixels,
              };
            }}
            images={{
              uAtlas: { src: "assets/objects.png", coords: "pixels", filter: "nearest", tile: "clamp" },
            }}
            style={() => {
              const o = safe();
              return { position: "absolute", left: o.bounds[0], top: o.bounds[1] };
            }}
          />
        ) : null
      }
    </>
  );
}

function ImpactSlot(props: { hit: () => { impact: Impact; age: number } | null }) {
  const active = computed(() => props.hit() !== null);
  const safe = () => props.hit() ?? FALLBACK_HIT;
  return (
    <>
      {() =>
        active() ? (
          <RuntimeShader
            source={IMPACT_SKSL}
            width={340}
            height={340}
            uniforms={() => {
              const item = safe();
              return {
                uAge: item.age,
                uSeed: item.impact.at,
                uDirection: item.impact.direction,
              };
            }}
            style={() => {
              const item = safe();
              return { position: "absolute", left: item.impact.position[0] - 170, top: item.impact.position[1] - 170 };
            }}
          />
        ) : null
      }
    </>
  );
}

const STACK_LIGHT_SVG = wrapSvg(
  `<defs><radialGradient id="stack-light" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1"><stop offset="0%" stop-color="#e8e8df" stop-opacity="1"/><stop offset="100%" stop-color="#e8e8df" stop-opacity="0"/></radialGradient></defs><g transform="translate(720 535) scale(76 184)"><circle cx="0" cy="0" r="1" fill="url(#stack-light)"/></g>`,
);

function MadeOfMotion() {
  const frame = useCurrentFrame();
  const inter = loadFontFile("assets/Inter_24pt-Bold.ttf");
  const serif = loadFontFile("assets/InstrumentSerif-Italic.ttf");
  const mono = loadFontFile("assets/JetBrainsMono-Regular.ttf");

  const ink = signal<InkArchive | null>(cachedInk);
  if (cachedInk === null) {
    const handle = delayRender("vector-ink");
    loadInkArchive().then(
      (archive) => {
        ink.set(archive);
        continueRender(handle);
      },
      (err: unknown) => cancelRender(err instanceof Error ? err.message : String(err)),
    );
  }

  const state = computed(() => {
    const g = Math.max(0, Math.min(TOTAL_FRAMES - 1, frame()));
    const { shot, local } = shotForFrame(g);
    const kind = shot.kind;
    const t = local / FPS;
    const live =
      kind === "portrait" ||
      kind === "thermal" ||
      kind === "hand" ||
      (kind === "question" && local === 0);
    const light = kind === "code" || kind === "motion" || kind === "feeling";
    return { g, shot, local, kind, t, live, light };
  });

  const bgKind = computed(() => {
    const s = state();
    if (s.kind === "signal") return "signal";
    if (s.kind === "portrait") return "portrait";
    if (s.kind === "thermal") return "thermal";
    if (s.kind === "hand" && s.local > 0) return "hand";
    return "paper";
  });

  const paperParams = computed(() => {
    const s = state();
    let mode = 0;
    let vignette = 0;
    if (s.kind === "ring" || s.kind === "carousel" || s.kind === "scatter") {
      mode = 0;
      vignette = 0.08;
    } else if (s.kind === "code" || s.kind === "motion" || s.kind === "feeling" || s.kind === "hand") {
      mode = 1;
      vignette = 0;
    } else if (s.kind === "pulse0") {
      mode = 0;
      vignette = 0.5;
    } else if (s.kind === "pulse1") {
      mode = 1;
      vignette = 0.5;
    } else if (s.kind === "pulse2") {
      mode = 2;
      vignette = 0.5;
    } else if (s.kind === "pulse3") {
      mode = s.local < 3 ? 1 : 0;
      vignette = 1.35;
    } else if (s.kind === "signature") {
      mode = 0;
      vignette = 0.025;
    }
    return { mode, vignette, time: s.t };
  });

  const activeObjects = computed((): { list: ObjectPose[]; opacity: number } => {
    const s = state();
    if (s.kind === "signal") {
      return { list: CHOREO.objects[s.g], opacity: evalTimeline(s.t, SIGNAL_OBJECTS_OPACITY) };
    }
    if (s.kind === "thermal") {
      return { list: CHOREO.objects[s.g], opacity: evalTimeline(s.t, THERMAL_OBJECTS_OPACITY) };
    }
    if (s.kind === "ring" || s.kind === "carousel" || s.kind === "scatter") {
      return { list: CHOREO.objects[s.g], opacity: 1 };
    }
    if (s.kind === "code") {
      return { list: [CHOREO.heroes.code[Math.min(s.local, CHOREO.heroes.code.length - 1)].object], opacity: 1 };
    }
    if (s.kind === "motion") {
      return { list: [CHOREO.heroes.motion[Math.min(s.local, CHOREO.heroes.motion.length - 1)].object], opacity: 1 };
    }
    if (s.kind === "feeling") {
      return { list: [CHOREO.heroes.feeling[Math.min(s.local, CHOREO.heroes.feeling.length - 1)].object], opacity: 1 };
    }
    if (s.kind === "hand" && s.local === 0) {
      const stack: ObjectPose[] = [];
      for (let i = 0; i < 12; i++) {
        const x = 720 + Math.cos(i * 0.55) * 130;
        stack.push(heroObject(i, x, 150 + i * 65, 170, i * 0.13));
      }
      return { list: stack, opacity: 1 };
    }
    if (s.kind === "pulse0" || s.kind === "pulse1" || s.kind === "pulse2" || s.kind === "pulse3") {
      const idx = s.kind === "pulse0" ? 0 : s.kind === "pulse1" ? 1 : s.kind === "pulse2" ? 2 : 3;
      const icons = [3, 0, 7, 4];
      return { list: [heroObject(icons[idx], 720, 540, 370, s.g * 0.13)], opacity: 1 };
    }
    return { list: [], opacity: 1 };
  });

  const activeImpacts = computed((): { impact: Impact; age: number }[] => {
    const s = state();
    if (s.kind !== "ring" && s.kind !== "carousel" && s.kind !== "scatter") return [];
    const out: { impact: Impact; age: number }[] = [];
    for (let i = 0; i < CHOREO.impacts.length; i++) {
      const hit = CHOREO.impacts[i];
      const age = s.g - hit.at;
      if (age >= 0 && age < 7) {
        out.push({ impact: hit, age });
      }
    }
    return out;
  });

  const preSvg = computed((): string | null => {
    const s = state();
    if (s.kind === "hand" && s.local === 0) {
      return STACK_LIGHT_SVG;
    }
    if (s.kind === "code" || s.kind === "motion" || s.kind === "feeling") {
      const body = inkAllSvg(ink(), s.g);
      return body.length > 0 ? wrapSvg(body) : null;
    }
    return null;
  });

  const fgSvg = computed((): string | null => {
    const s = state();
    const archive = ink();
    const interName = inter() || "Inter 24pt";
    const serifName = serif() || "Instrument Serif";
    const monoName = mono() || "JetBrains Mono";
    let body = "";
    if (s.kind === "question") {
      body = openingSvg(s.local, interName) + inkQuestionSvg(archive, s.g, s.local);
    } else if (s.kind === "signal") {
      const color = s.local === 0 ? "#f4eee0" : "#161616";
      const youColor = s.local >= 39 ? "#fff4df" : color;
      const tail = " turn a few lines of code into a feeling?";
      body =
        inkAllSvg(archive, s.g) +
        `<text x="720" y="554" dx="${dxAttr(7, -1.25)}" font-family="${interName}" font-weight="700" font-size="54" fill="${color}" text-anchor="middle">how do <tspan dx="${dxAttr(3, -1.25, -1.25)}" fill="${youColor}">you</tspan><tspan dx="${dxAttr(tail.length, -1.25, -1.25)}">${tail}</tspan></text>`;
    } else if (s.kind === "portrait") {
      const copy =
        s.local <= 34
          ? "you don\u2019t."
          : s.local <= 38
            ? "you give"
            : s.local <= 42
              ? "you give it"
              : "you give it fframes.";
      const color = s.local >= 51 ? "#181714" : "#f3eee1";
      body = inkAllSvg(archive, s.g) + labelSvg(copy, 208, 554, 46, color, false, interName);
    } else if (s.kind === "ring" || s.kind === "carousel" || s.kind === "scatter") {
      body =
        inkAllSvg(archive, s.g) +
        (s.kind === "scatter" && s.local > 23 ? labelSvg("from your mind", 720, 552, 32, "#1d1916", true, interName) : "");
    } else if (s.kind === "code" || s.kind === "motion" || s.kind === "feeling") {
      const list = s.kind === "code" ? CHOREO.heroes.code : s.kind === "motion" ? CHOREO.heroes.motion : CHOREO.heroes.feeling;
      const exposure = list[Math.min(s.local, list.length - 1)];
      body = heroTypeBlockSvg(s.local, s.kind, exposure.titleOpacity, interName, serifName, monoName);
    } else if (s.kind === "hand") {
      const copy = s.local <= 2 ? "from" : s.local <= 5 ? "from your" : "from your mind";
      const secondOpacity = evalTimeline(s.t, HAND_SECOND_LINE_OPACITY);
      body =
        inkAllSvg(archive, s.g) +
        labelSvg(copy, 208, 554, 42, "#f1ecdf", false, interName) +
        `<g opacity="${secondOpacity}">${labelSvg("to every frame.", 1050, 554, 42, "#f1ecdf", false, interName)}</g>`;
    } else if (s.kind === "pulse0" || s.kind === "pulse1" || s.kind === "pulse2" || s.kind === "pulse3") {
      const idx = s.kind === "pulse0" ? 0 : s.kind === "pulse1" ? 1 : s.kind === "pulse2" ? 2 : 3;
      const color = idx === 0 ? "#27221c" : "#ede9df";
      const letters = ["M", "O", "V", "E"];
      for (let i = 0; i <= idx; i++) {
        body += labelSvg(letters[i], 250 + i * 312, 552, 32, color, true, interName);
      }
    } else if (s.kind === "signature") {
      const poses = CHOREO.flight[Math.min(s.local, CHOREO.flight.length - 1)];
      body = signatureSvg(archive, s.g, s.local, poses, serifName, monoName);
    }

    if (!s.live) {
      body += dustSvg(s.g, s.light);
    }
    return body.length > 0 ? wrapSvg(body) : null;
  });

  const showPrint = computed(() => !state().live);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <Audio src="assets/soundtrack.wav" />

      {() => {
        const bg = bgKind();
        if (bg === "signal") {
          return (
            <RuntimeShader
              source={SIGNAL_SKSL}
              width={W}
              height={H}
              uniforms={() => {
                const s = state();
                const pose =
                  s.local === 0
                    ? [1240, 540, 170, 670, 0, 0.42]
                    : s.local === 1
                      ? [550, 540, 680, 660, 0.17, 0.42]
                      : s.local === 2
                        ? [350, 540, 740, 950, -0.68, 0.38]
                        : STAR[Math.min(s.local - 3, 37)];
                return {
                  iResolution: [W, H, 1],
                  iTime: s.t,
                  iFrame: s.local,
                  uPose: [pose[0], pose[1], pose[2], pose[3]],
                  uAngle: pose[4],
                  uPower: pose[5],
                };
              }}
              style={{ position: "absolute", left: 0, top: 0 }}
            />
          );
        }
        if (bg === "portrait") {
          return (
            <RuntimeShader
              source={PERFORMANCE_SKSL}
              width={W}
              height={H}
              uniforms={() => ({ iFrame: state().local })}
              images={() => ({
                uSource: {
                  video: "assets/portrait-clean.mp4",
                  time: state().t,
                  coords: "output" as const,
                  filter: "linear" as const,
                  tile: "clamp" as const,
                },
              })}
              style={{ position: "absolute", left: 0, top: 0 }}
            />
          );
        }
        if (bg === "thermal") {
          return (
            <RuntimeShader
              source={THERMAL_CUT_SKSL}
              width={W}
              height={H}
              uniforms={() => ({ iFrame: state().local })}
              style={{ position: "absolute", left: 0, top: 0 }}
            />
          );
        }
        if (bg === "hand") {
          return (
            <RuntimeShader
              source={HAND_SKSL}
              width={W}
              height={H}
              uniforms={() => {
                const s = state();
                const [ax, ay, x, y, w, h] = HAND[Math.min(s.local, 50)];
                return {
                  uAtlas: [ax, ay],
                  uRect: [x, y, w, h],
                  iTime: s.t,
                  iFrame: s.local,
                };
              }}
              images={{
                uField: { src: "assets/hand-field.png", coords: "pixels", filter: "linear", tile: "clamp" },
              }}
              style={{ position: "absolute", left: 0, top: 0 }}
            />
          );
        }
        return (
          <RuntimeShader
            source={PAPER_SKSL}
            width={W}
            height={H}
            uniforms={() => {
              const p = paperParams();
              return {
                iResolution: [W, H, 1],
                iTime: p.time,
                uMode: p.mode,
                uVignette: p.vignette,
              };
            }}
            style={{ position: "absolute", left: 0, top: 0 }}
          />
        );
      }}

      <SvgLayer svg={preSvg} />

      <View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: W,
          height: H,
          opacity: activeObjects().opacity,
        }}
      >
        {OBJECT_SLOTS.map((slot) => (
          <ObjectSlot pose={() => activeObjects().list[slot] ?? null} />
        ))}
      </View>

      {IMPACT_SLOTS.map((slot) => (
        <ImpactSlot hit={() => activeImpacts()[slot] ?? null} />
      ))}

      <SvgLayer svg={fgSvg} />

      {() =>
        showPrint() ? (
          <RuntimeShader
            source={PRINT_SKSL}
            width={W}
            height={H}
            uniforms={() => ({
              iTime: state().t,
              uStrength: 0.045,
            })}
            style={{ position: "absolute", left: 0, top: 0 }}
          />
        ) : null
      }
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition
    id="made-of-motion"
    width={W}
    height={H}
    fps={FPS}
    durationInFrames={TOTAL_FRAMES}
    background="#000000"
    component={MadeOfMotion}
  />
));
