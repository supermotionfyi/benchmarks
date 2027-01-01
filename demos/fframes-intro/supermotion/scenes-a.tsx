import { Canvas, View, type CanvasRenderingContext2D } from "nsh";
import { AbsoluteFill, RuntimeShader, useCurrentFrame, Video } from "supermotion";

import betaPoster from "./assets/beta_poster.jpg";
import leftClip from "./assets/left_clip.mp4";
import rightClip from "./assets/right_clip.mp4";
import {
  BEAT,
  beatTime,
  cubicInOut,
  dampSpring,
  expoIn,
  expoOut,
  FPS,
  fract,
  gbeat,
  gsec,
  hash,
  HEIGHT,
  lerp,
  prog,
  pulse,
  quartOut,
  remEuclid,
  SCENE_WINDOWS,
  snap,
  WIDTH,
} from "./beat";
import { COMMITS, HISTORY, LINES_OF_RUST, PROMPT_TEXT, RELEASE_LABEL } from "./facts";
import { CONTOUR_SKSL, DEVELOP_SKSL, KEY_SKSL, TUNNEL_SKSL, TUNNEL_SOURCE_LINES } from "./shaders";
import {
  BG,
  BONE,
  COND,
  DISPLAY,
  drawCallout,
  drawCorners,
  drawLabel,
  drawLetters,
  drawRoundRectPath,
  drawSlam,
  drawText,
  GREY,
  INK,
  measureRaw,
  MONO,
  ORANGE,
  SERIF,
  thousands,
  timecode,
  withGlitchBands,
} from "./ui";

const FULL_RES: readonly [number, number, number] = [WIDTH, HEIGHT, 1];

const PROMPT_OUTPUT: readonly (readonly [boolean, string])[] = [
  [true, "Explored skills/fframes-video"],
  [false, "Read SKILL.md, design.md, audio.md"],
  [true, "Edited src/lib.rs"],
  [true, "Ran cargo run --release -- timeline"],
  [true, "Ran cargo run --release -- strip all -n 24"],
];

export function PromptScene() {
  const localFrame = useCurrentFrame();
  const enterAt = beatTime(-1);
  const splitIdx = (() => {
    const idx = PROMPT_TEXT.indexOf(". ");
    return idx >= 0 ? idx + 2 : PROMPT_TEXT.length;
  })();

  return (
    <AbsoluteFill>
      <RuntimeShader
        source={CONTOUR_SKSL}
        width={WIDTH}
        height={HEIGHT}
        uniforms={{
          iResolution: FULL_RES,
          iTime: () => localFrame() / FPS,
          uWell: [0.74, 0.62],
          uDepth: 0.6,
          uDensity: 16,
          uBright: () => {
            const after = localFrame() / FPS - enterAt;
            const flash = after > 0 ? Math.exp(-after * 9) : 0;
            return 0.35 + flash * 0.4;
          },
          uInk: "#8a857c",
          uHot: ORANGE,
        }}
      />
      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const t = localFrame() / FPS;
          const chars = PROMPT_TEXT.length;
          const typed = Math.min(chars, Math.max(0, Math.floor(8 + (t - 0.02) * 44)));
          const shown = PROMPT_TEXT.slice(0, typed);
          const done = typed >= chars;
          const caretOn = !done || fract(t * 3) < 0.55;
          const line1 = shown.slice(0, splitIdx);
          const line2 = shown.slice(splitIdx);
          const adv = 64 * 0.6;
          const onSecond = typed > splitIdx;
          const caretX = 240 + (onSecond ? typed - splitIdx : typed) * adv;
          const caretY = onSecond ? 612 : 522;
          const after = t - enterAt;
          const lift = after > 0 ? -expoOut(after / 0.25) * 200 : 0;

          cx.save();
          cx.translate(0, lift);
          drawText(cx, "CODEX  ·  ~/dev/fframes", 160, 366, {
            family: MONO,
            weight: 500,
            size: 22,
            spacing: 2,
            fill: GREY,
          });
          drawText(cx, RELEASE_LABEL, 1760, 366, {
            family: MONO,
            weight: 500,
            size: 28,
            spacing: 2,
            fill: GREY,
            align: "end",
          });
          drawRoundRectPath(cx, 140, 400, 1640, 270, 18);
          cx.save();
          cx.globalAlpha = 0.85;
          cx.fillStyle = "#0f0e0d";
          cx.fill();
          cx.restore();
          cx.strokeStyle = after > 0 ? ORANGE : "#4a4640";
          cx.lineWidth = 2;
          cx.stroke();

          drawText(cx, "›", 180, 522, { family: MONO, weight: 600, size: 64, fill: ORANGE });
          drawText(cx, line1, 240, 522, { family: MONO, weight: 500, size: 64, fill: BONE });
          drawText(cx, line2, 240, 612, { family: MONO, weight: 500, size: 64, fill: ORANGE });
          if (caretOn && after <= 0) {
            cx.fillStyle = ORANGE;
            cx.fillRect(caretX + 4, caretY - 50, 32, 64);
          }
          cx.restore();

          cx.save();
          cx.translate(0, -40);
          for (let i = 0; i < PROMPT_OUTPUT.length; i++) {
            const [call, text] = PROMPT_OUTPUT[i];
            const at = enterAt + 0.05 + i * 0.07;
            const o = prog(t, at, at + 0.06);
            if (o <= 0.001) continue;
            const y = 560 + i * 44;
            cx.save();
            cx.globalAlpha = o;
            if (call) {
              cx.fillStyle = ORANGE;
              cx.beginPath();
              cx.arc(172, y - 9, 7, 0, Math.PI * 2);
              cx.fill();
            } else {
              cx.strokeStyle = GREY;
              cx.lineWidth = 2;
              cx.beginPath();
              cx.moveTo(204, y - 26);
              cx.lineTo(204, y - 9);
              cx.lineTo(222, y - 9);
              cx.stroke();
            }
            drawText(cx, text, call ? 200 : 236, y, { family: MONO, size: 28, fill: "#b9b4ab" });
            cx.restore();
          }
          cx.restore();
        }}
      />
    </AbsoluteFill>
  );
}

function drawTitleBlock(cx: CanvasRenderingContext2D, date: string, o: number): void {
  if (o <= 0.001) return;
  const sheets = `1 OF ${HISTORY.count}`;
  cx.save();
  cx.globalAlpha *= o;
  cx.save();
  cx.globalAlpha *= 0.7;
  cx.fillStyle = BG;
  cx.fillRect(1290, 800, 470, 150);
  cx.restore();
  cx.strokeStyle = GREY;
  cx.lineWidth = 1.5;
  cx.strokeRect(1290, 800, 470, 150);
  cx.beginPath();
  cx.moveTo(1290, 850);
  cx.lineTo(1760, 850);
  cx.moveTo(1290, 900);
  cx.lineTo(1760, 900);
  cx.moveTo(1400, 800);
  cx.lineTo(1400, 950);
  cx.moveTo(1600, 850);
  cx.lineTo(1600, 950);
  cx.stroke();

  const row = (x: number, y: number, text: string, fill: string) =>
    drawText(cx, text, x, y, { family: MONO, size: 18, spacing: 1.5, fill });
  row(1306, 832, "TITLE", GREY);
  row(1416, 832, "FFRAMES — PROOF OF CONCEPT", BONE);
  row(1306, 882, "DRAWN", GREY);
  row(1416, 882, "dmtrKovalenko", BONE);
  row(1616, 882, "REV 1", GREY);
  row(1306, 932, "SHEET", GREY);
  row(1416, 932, sheets, BONE);
  row(1616, 932, date, ORANGE);
  cx.restore();
}

function drawFirstCommit(cx: CanvasRenderingContext2D, lb: number): void {
  const first = COMMITS[0];
  if (!first) return;
  const year = first.date.slice(0, 4);
  const yearsAgo = `${Math.trunc(HISTORY.days / 365)} YEARS AGO`;
  const dateAndAuthor = `${first.date}   Dmitriy Kovalenko`;
  const message = `“${first.message}”`;
  const exit = expoIn(prog(lb, 7.6, 8));
  const fullCmd = "$ git log --reverse | head -1";
  const typed = Math.min(fullCmd.length, Math.max(0, Math.floor((lb / 0.8) * fullCmd.length)));
  const command = fullCmd.slice(0, typed);
  const underline = Math.max(0.5, quartOut(prog(lb, 3, 4)) * 1120);
  const meta = prog(lb, 4, 4.4);
  const hashW = 7 * 36 * 0.6;

  cx.save();
  cx.globalAlpha *= 1 - exit;
  cx.translate(0, -exit * 120);
  drawText(cx, command, 160, 220, { family: MONO, weight: 500, size: 30, fill: GREY });
  drawLetters(cx, 150, 690, year, DISPLAY, 440, 400, BONE, -8, (i) => {
    const s = snap(lb - i);
    return [0, (1 - s) * 160, prog(lb, i, i + 0.15), 0.85 + 0.15 * s];
  });
  cx.fillStyle = ORANGE;
  cx.fillRect(160, 740, underline, 10);
  if (meta > 0.001) {
    cx.save();
    cx.globalAlpha *= meta;
    drawText(cx, first.hash, 160, 826, { family: MONO, weight: 600, size: 36, fill: ORANGE });
    drawText(cx, dateAndAuthor, 160 + hashW + 30, 826, { family: MONO, weight: 500, size: 36, fill: BONE });
    drawText(cx, message, 1030, 832, { family: SERIF, italic: true, size: 64, fill: ORANGE });
    cx.restore();
  }
  drawCallout(cx, 160 + hashW / 2, 842, 160 + hashW / 2, 980, "FIRST COMMIT", ORANGE, prog(lb, 5, 5.8));
  drawCallout(cx, 1270, 520, 1420, 360, yearsAgo, BONE, prog(lb, 5.5, 6.3));
  drawTitleBlock(cx, first.date, prog(lb, 6, 6.4));
  cx.restore();
}

function drawHistory(cx: CanvasRenderingContext2D, lb: number): void {
  const n = COMMITS.length;
  if (n === 0) return;
  const enter = expoOut(prog(lb, 0, 0.5));
  const exit = expoIn(prog(lb, 7.6, 8));
  const pos = cubicInOut(prog(lb, 0.3, 7.4)) * (n - 1);
  const current = Math.round(pos);
  const lineH = 44;
  const centerY = 560;
  const first = Math.floor(pos) - 11;

  cx.save();
  cx.globalAlpha *= enter * (1 - exit);
  cx.translate(0, (1 - enter) * 80 - exit * 80);

  cx.save();
  cx.globalAlpha *= 0.12;
  cx.fillStyle = ORANGE;
  cx.fillRect(140, centerY - 34, 1060, 48);
  cx.restore();
  cx.fillStyle = ORANGE;
  cx.fillRect(140, centerY - 34, 4, 48);

  for (let i = first; i < first + 24; i++) {
    if (i < 0 || i >= n) continue;
    const c = COMMITS[i];
    const y = centerY + (i - pos) * lineH;
    const dist = Math.abs((y - centerY) / 480);
    const o = Math.pow(Math.max(0, Math.min(1, 1 - dist)), 1.5);
    if (o <= 0.001) continue;
    const isCurrent = i === current;
    const msg = c.message.replace(/[^\x00-\x7f]/g, "").slice(0, 48);
    const textColor = isCurrent ? BONE : "#8f8a82";
    cx.save();
    cx.globalAlpha *= o;
    drawText(cx, c.hash, 160, y, { family: MONO, weight: 600, size: 26, fill: isCurrent ? ORANGE : "#6d4a36" });
    drawText(cx, c.date, 310, y, { family: MONO, weight: 500, size: 26, fill: GREY });
    drawText(cx, msg, 510, y, { family: MONO, weight: 500, size: 26, fill: textColor });
    cx.restore();
  }

  const c = COMMITS[Math.min(current, n - 1)];
  const year = c.date.slice(0, 4);
  const count = `#${String(current + 1).padStart(3, "0")} / ${n}`;
  drawText(cx, year, 1770, 600, { family: DISPLAY, size: 300, spacing: -10, fill: ORANGE, align: "end" });
  drawText(cx, count, 1770, 680, { family: MONO, weight: 500, size: 36, fill: BONE, align: "end" });
  drawText(cx, c.date, 1770, 730, { family: MONO, weight: 500, size: 26, fill: GREY, align: "end" });
  cx.restore();
}

function drawStats(cx: CanvasRenderingContext2D, lb: number): void {
  const items: readonly (readonly [number, string, string])[] = [
    [
      Math.trunc(HISTORY.days / 365),
      "YEARS",
      `${HISTORY.since} → ${HISTORY.until}  ·  ${thousands(HISTORY.days)} DAYS`,
    ],
    [HISTORY.count, "COMMITS", "FROM THE FIRST “POC” TO TODAY"],
    [LINES_OF_RUST, "LINES OF RUST", "FFMPEG · SVG · SKIA · EDITOR · CLI"],
  ];
  const bar = Math.floor(lb / 4);
  const local = lb - bar * 4;
  if (bar < 3) {
    const [value, unit, caption] = items[bar];
    const num = thousands(value);
    const enter = expoOut(prog(local, 0, 0.7));
    const exit = expoIn(prog(local, 3.65, 4));
    const x = 150 + (1 - enter) * 260 - exit * 300;
    const numW = measureRaw(cx, DISPLAY, 400, 400, false, num) - 10 * num.length;
    const unitS = snap(local - 0.5);
    const unitW = measureRaw(cx, DISPLAY, 110, 400, false, unit) - 3 * unit.length;
    const fits = 150 + numW + 40 + unitW < 1770;
    const ux = fits ? numW + 40 : 8;
    const uy = fits ? 0 : 130;
    const capY = fits ? 0 : 130;
    const cap = prog(local, 1, 1.4);
    const shown = thousands(Math.round(value * expoOut(prog(local, 0, 1.3))));

    cx.save();
    cx.globalAlpha *= 1 - exit;
    cx.translate(x, 0);
    drawText(cx, shown, 0, 640, { family: DISPLAY, size: 400, spacing: -10, fill: BONE });
    cx.save();
    cx.translate(ux, uy + (1 - unitS) * 60);
    cx.globalAlpha *= Math.min(1, Math.max(0, unitS));
    drawText(cx, unit, 0, 640, { family: DISPLAY, size: 110, spacing: -3, fill: ORANGE });
    cx.restore();
    cx.fillStyle = ORANGE;
    cx.fillRect(4, 700 + capY, Math.max(0.5, cap * 60), 4);
    drawText(cx, caption, 4, 760 + capY, {
      family: MONO,
      weight: 500,
      size: 30,
      spacing: 3,
      fill: BONE,
      opacity: cap,
    });
    cx.restore();
    return;
  }

  const a = snap(local);
  const exit = expoIn(prog(local, 3.7, 4));
  cx.save();
  cx.globalAlpha *= 1 - exit;
  drawText(cx, "ONE IDEA", 160, 330, {
    family: MONO,
    weight: 600,
    size: 34,
    spacing: 6,
    fill: ORANGE,
    opacity: Math.min(1, Math.max(0, a)),
  });
  drawSlam(cx, { x: 150, y: 620, text: "video =", family: DISPLAY, size: 190, fill: BONE }, local - 1, 0, 150);
  drawSlam(
    cx,
    { x: 905, y: 628, text: "f(frame)", family: SERIF, size: 270, fill: ORANGE, italic: true },
    local - 2,
    260,
    0,
  );
  cx.restore();
}

export function OriginScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.origin.from;
  const lb = () => gbeat(baseFrame + localFrame());

  return (
    <AbsoluteFill>
      <RuntimeShader
        source={CONTOUR_SKSL}
        width={WIDTH}
        height={HEIGHT}
        uniforms={{
          iResolution: FULL_RES,
          iTime: () => localFrame() / FPS,
          uWell: () => [0.7 - prog(lb(), 0, 32) * 0.25, 0.58],
          uDepth: 0.8,
          uDensity: 18,
          uBright: 0.42,
          uInk: "#8a857c",
          uHot: ORANGE,
        }}
      />
      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const t = lb();
          if (t < 8) drawFirstCommit(cx, t);
          else if (t < 16) drawHistory(cx, t - 8);
          else drawStats(cx, t - 16);
        }}
      />
    </AbsoluteFill>
  );
}

const KW = ORANGE;
const TY = "#d9c7a8";
const PL = BONE;
const PU = "#8f8a82";
const ST = "#f3a676";

const CODE_LINES: readonly (readonly (readonly [string, string])[])[] = [
  [
    ["impl ", KW],
    ["Video ", TY],
    ["for ", KW],
    ["Intro ", TY],
    ["{", PU],
  ],
  [
    ["    const ", KW],
    ["FPS", PL],
    [": ", PU],
    ["usize ", TY],
    ["= ", PU],
    ["60", ST],
    [";", PU],
  ],
  [],
  [
    ["    fn ", KW],
    ["render_frame", PL],
    ["(", PU],
    ["&self", KW],
    [", ", PU],
    ["frame", PL],
    [": ", PU],
    ["Frame", TY],
    [") -> ", PU],
    ["Svgr ", TY],
    ["{", PU],
  ],
  [
    ["        let ", KW],
    ["y ", PL],
    ["= ", PU],
    ["spring", PL],
    ["(frame.", PU],
    ["seconds", PL],
    ["());", PU],
  ],
  [
    ["        svgr!", KW],
    ["(<", PU],
    ["text ", PL],
    ["y", TY],
    ["={y}>", PU],
    ['"EVERY FRAME"', ST],
    ["</", PU],
    ["text", PL],
    [">)", PU],
  ],
  [["    }", PU]],
  [["}", PU]],
];

const CODE_TOTAL = CODE_LINES.reduce((acc, line) => acc + line.reduce((s, [t]) => s + t.length, 0), 0);

export function CodeScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.code.from;

  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
      draw={(cx) => {
        const gf = baseFrame + localFrame();
        const b = gbeat(gf);
        const lb = b - 32;
        withGlitchBands(cx, b, () => {
          if (lb >= 14) {
            const l = lb - 14;
            const o = prog(l, 0, 0.2);
            const w = snap(l - 0.9);
            cx.fillStyle = BG;
            cx.fillRect(0, 0, WIDTH, HEIGHT);
            drawText(cx, "RENDERED ON THE", 960, 560, {
              family: MONO,
              weight: 500,
              size: 40,
              spacing: 12,
              fill: GREY,
              align: "middle",
              opacity: o,
            });
            cx.fillStyle = ORANGE;
            cx.fillRect(960 - 30 * w, 600, Math.max(0.5, 60 * w), 4);
            return;
          }

          const codeX = 150;
          const codeY = 300;
          const codeSize = 34;
          const lineH = 56;
          const adv = codeSize * 0.6;
          const typed = Math.floor(Math.pow(expoOut(prog(lb, 0, 7)), 0.7) * CODE_TOTAL);
          const dim = 1 - 0.75 * prog(lb, 12, 12.3);
          const caretOn = fract(lb * 2) < 0.6;

          cx.save();
          cx.globalAlpha *= dim;
          drawText(cx, "SRC/LIB.RS", codeX, 220, { family: MONO, weight: 500, size: 22, spacing: 3, fill: GREY });
          cx.save();
          cx.globalAlpha *= 0.5;
          cx.fillStyle = GREY;
          cx.fillRect(codeX, 236, 1000, 1);
          cx.restore();

          let left = typed;
          let caretX = codeX;
          let caretY = codeY;
          for (let li = 0; li < CODE_LINES.length; li++) {
            const line = CODE_LINES[li];
            const y = codeY + li * lineH;
            let col = 0;
            for (let si = 0; si < line.length; si++) {
              const [text, color] = line[si];
              const n = text.length;
              const take = Math.min(n, left);
              if (take > 0) {
                const rawPart = text.slice(0, take);
                let lead = 0;
                while (lead < rawPart.length && rawPart[lead] === " ") lead++;
                const part = rawPart.slice(lead);
                const x = codeX + (col + lead) * adv;
                if (part.length > 0) {
                  drawText(cx, part, x, y, { family: MONO, weight: 500, size: codeSize, fill: color });
                }
              }
              left -= take;
              col += take;
              if (take < n) break;
            }
            if (left > 0 || col > 0) {
              caretX = codeX + col * adv;
              caretY = y;
            }
            if (left === 0) break;
          }

          if (caretOn) {
            cx.fillStyle = ORANGE;
            cx.fillRect(caretX + 2, caretY - 28, 16, 36);
          }
          drawCallout(
            cx,
            codeX + 13 * adv,
            codeY + 3 * lineH - 40,
            codeX + 13 * adv,
            190,
            "CALLED FOR EVERY FRAME",
            ORANGE,
            prog(lb, 8, 8.8),
          );
          drawCallout(
            cx,
            codeX + 13 * adv,
            codeY + 5 * lineH + 12,
            520,
            790,
            "RETURNS AN SVG TREE",
            BONE,
            prog(lb, 9, 9.8),
          );
          cx.restore();

          const appear = expoOut(prog(lb, 3, 4));
          if (appear > 0.001) {
            const exit = expoIn(prog(lb, 11.7, 12));
            const x = 1190;
            const y = 320;
            const w = 600;
            const h = 338;
            const beatPhase = lb - Math.floor(lb);
            const bounce = dampSpring(beatPhase * BEAT, 260, 14);
            const ty = (1 - bounce) * -60;
            const fnum = `FRAME ${String(gf).padStart(5, "0")}`;

            cx.save();
            cx.globalAlpha *= appear * (1 - exit);
            cx.translate((1 - appear) * 120, 0);
            cx.fillStyle = "#141312";
            cx.fillRect(x, y, w, h);
            cx.strokeStyle = "#3a3733";
            cx.lineWidth = 1.5;
            cx.strokeRect(x, y, w, h);
            drawCorners(cx, x - 14, y - 14, w + 28, h + 28, 18, ORANGE, 2);

            cx.save();
            cx.beginPath();
            cx.rect(x, y, w, h);
            cx.clip();
            drawText(cx, "EVERY FRAME", x + w / 2, y + h / 2 + 30 + ty, {
              family: DISPLAY,
              size: 76,
              spacing: -2,
              fill: BONE,
              align: "middle",
            });
            cx.restore();

            drawLabel(cx, x, y + h + 44, "OUTPUT", GREY, 18, "start");
            drawLabel(cx, x + w, y + h + 44, fnum, ORANGE, 18, "end");
            drawCallout(
              cx,
              x + w / 2,
              y + h + 14,
              x + w / 2 - 40,
              820,
              "DRAWN BY SKIA ON THE GPU",
              ORANGE,
              prog(lb, 10, 10.8),
            );
            cx.restore();
          }

          if (lb >= 12) {
            const l = lb - 12;
            drawSlam(cx, { x: 150, y: 560, text: "EVERY", family: DISPLAY, size: 250, fill: BONE }, l, 0, 190);
            drawSlam(cx, { x: 150, y: 800, text: "FRAME.", family: DISPLAY, size: 250, fill: ORANGE }, l - 1, 0, 190);
          }
        });
      }}
    />
  );
}

const GPU_NODES: readonly (readonly [string, string])[] = [
  ["svgr!", "SVG TREE / FRAME"],
  ["SKIA", "GANESH, GPU"],
  ["METAL", "VULKAN ON LINUX"],
  ["FFMPEG", "H.264 · HEVC · VP9"],
  [".MP4", "OUT.MP4"],
];

export function GpuScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.gpu.from;

  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
      draw={(cx) => {
        const lb = gbeat(baseFrame + localFrame()) - 48;
        if (lb < 2) {
          const s = 1 + (1 - expoOut(lb / 0.35)) * 0.18;
          const shake = (1 - prog(lb, 0, 0.5)) * 14;
          const dx = (hash(lb * 97) - 0.5) * shake;
          const dy = (hash(lb * 53 + 3) - 0.5) * shake;
          const dot = snap(lb - 1);
          const dotO = prog(lb, 1, 1.05);

          cx.fillStyle = ORANGE;
          cx.fillRect(0, 0, WIDTH, HEIGHT);
          cx.save();
          cx.translate(dx, dy);
          cx.translate(150, 790);
          cx.scale(s, s);
          cx.translate(-150, -790);
          drawText(cx, "GPU", 120, 880, { family: DISPLAY, size: 760, spacing: -40, fill: INK });
          if (dotO > 0.001) {
            cx.save();
            cx.globalAlpha = dotO;
            cx.fillStyle = INK;
            cx.fillRect(1605, 765 + (1 - dot) * -300, 115, 115);
            cx.restore();
          }
          cx.restore();

          const hdr = (x: number, text: string, align: "start" | "end" = "start") =>
            drawText(cx, text, x, 170, { family: MONO, weight: 600, size: 22, spacing: 4, fill: INK, align });
          hdr(130, "SKIA");
          hdr(330, "METAL");
          hdr(540, "VULKAN");
          hdr(1790, "NO BROWSER IN THE LOOP", "end");
          cx.fillStyle = INK;
          cx.fillRect(130, 196, 1660, 3);
          return;
        }

        const l = lb - 2;
        const titleIn = snap(l);
        const exit = expoIn(prog(l, 5.7, 6));
        const x0 = 190;
        const gap = 330;
        const y = 640;

        cx.save();
        cx.globalAlpha *= 1 - exit;

        cx.save();
        cx.globalAlpha *= prog(l, 0, 0.1);
        cx.translate(0, (1 - titleIn) * 60);
        drawText(cx, "DIRECTLY ON", 186, 330, { family: DISPLAY, size: 120, spacing: -4, fill: BONE });
        drawText(cx, "THE GPU.", 186, 450, { family: DISPLAY, size: 120, spacing: -4, fill: ORANGE });
        cx.restore();

        for (let i = 0; i < 4; i++) {
          const at = 0.6 + i * 0.35;
          const p = expoOut(prog(l, at, at + 0.5));
          const xa = x0 + i * gap + 250;
          const len = gap - 250;
          cx.fillStyle = "#5a564f";
          cx.fillRect(xa, y - 1, Math.max(0.5, len * p), 2);
          if (l > at + 0.5) {
            cx.fillStyle = ORANGE;
            for (let k = 0; k < 3; k++) {
              const phase = remEuclid(l * 2 + k / 3 + i * 0.21, 1);
              cx.fillRect(xa + phase * len - 6, y - 4, 12, 8);
            }
          }
        }

        for (let i = 0; i < GPU_NODES.length; i++) {
          const [name, sub] = GPU_NODES[i];
          const at = 0.4 + i * 0.35;
          const o = prog(l, at, at + 0.1);
          if (o <= 0.001) continue;
          const s = snap(l - at);
          const x = x0 + i * gap;
          const hot = i === 2;
          cx.save();
          cx.globalAlpha *= o;
          cx.translate(x, y + (1 - s) * 50);
          cx.fillStyle = hot ? ORANGE : "#121110";
          cx.fillRect(0, -70, 250, 140);
          cx.strokeStyle = hot ? ORANGE : "#5a564f";
          cx.lineWidth = 2;
          cx.strokeRect(0, -70, 250, 140);
          drawText(cx, name, 125, 8, { family: DISPLAY, size: 40, fill: hot ? INK : BONE, align: "middle" });
          drawText(cx, sub, 125, 46, {
            family: MONO,
            weight: 500,
            size: 15,
            spacing: 1.5,
            fill: hot ? INK : GREY,
            align: "middle",
          });
          cx.restore();
        }

        drawLabel(cx, 190, 820, "NO HEADLESS BROWSER. NO SCREENSHOTS. NO REACT.", GREY, 22, "start");
        drawText(cx, "1920×1080 · 60 FPS", 1730, 450, {
          family: MONO,
          weight: 600,
          size: 30,
          fill: ORANGE,
          align: "end",
          opacity: prog(l, 2, 2.2),
        });
        cx.restore();
      }}
    />
  );
}

const TEXT_ROWS: readonly string[] = [
  "TEXT · SHAPED · MEASURED · WRAPPED · ",
  "KERNING · LIGATURES · 60 FPS · ",
  "EVERY GLYPH ON THE GPU · ",
  "TEXT · TEXT · TEXT · TEXT · ",
  "FONTS COMPILED INTO THE BINARY · ",
  "TYPOGRAPHY IS CODE · ",
  "TEXT · SHAPED · MEASURED · ",
  "WORD BY WORD · LINE BY LINE · ",
];

export function TextScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.text.from;

  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
      draw={(cx) => {
        const b = gbeat(baseFrame + localFrame());
        const lb = b - 56;
        withGlitchBands(cx, b, () => {
          const exit = expoIn(prog(lb, 5.7, 6));
          const lit = (Math.floor(Math.max(0, lb)) * 3 + 1) % TEXT_ROWS.length;
          cx.save();
          cx.globalAlpha *= 1 - exit;

          for (let i = 0; i < TEXT_ROWS.length; i++) {
            const text = TEXT_ROWS[i];
            const w = measureRaw(cx, COND, 160, 400, false, text);
            const dir = i % 2 === 0 ? -1 : 1;
            const speed = 260 + ((i * 37) % 140);
            const enter = expoOut(prog(lb, i * 0.05, 0.6 + i * 0.05));
            const offset = remEuclid(lb * BEAT * speed * dir, w) - w + (1 - enter) * 900 * dir;
            const y = 150 + i * 140;
            const isLit = i === lit;
            const flash = isLit ? pulse(lb, 5) : 0;
            cx.save();
            cx.globalAlpha *= 0.7 + flash * 0.3;
            for (let k = 0; k < 4; k++) {
              const x = offset + k * w;
              if (isLit) {
                drawText(cx, text, x, y, { family: COND, size: 160, fill: ORANGE });
              } else {
                drawText(cx, text, x, y, { family: COND, size: 160, stroke: "#4b4741", strokeWidth: 1.6 });
              }
            }
            cx.restore();
          }

          cx.fillStyle = BG;
          cx.fillRect(120, 360, 690, 270);
          drawText(cx, "TEXT", 150, 560, { family: DISPLAY, size: 170, spacing: -6, fill: BONE });
          drawLabel(cx, 154, 408, "01", ORANGE, 26, "start");
          drawLabel(cx, 154, 610, "SHAPED · MEASURED · WRAPPED", GREY, 18, "start");
          cx.restore();
        });
      }}
    />
  );
}

export function ImageScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.image.from;
  const lb = () => gbeat(baseFrame + localFrame()) - 62;
  const ix = 560;
  const iy = 300;
  const iw = 1060;
  const ih = 596;
  const cy = iy + ih / 2;

  return (
    <AbsoluteFill>
      <View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: WIDTH,
          height: HEIGHT,
          opacity: 1 - expoIn(prog(lb(), 3.7, 4)),
        }}
      >
        <RuntimeShader
          source={DEVELOP_SKSL}
          width={iw}
          height={ih}
          style={{
            position: "absolute",
            left: 960 + (ix - 960) * (0.94 + 0.06 * expoOut(prog(lb(), 0, 0.6))),
            top: cy + (iy - cy) * (0.94 + 0.06 * expoOut(prog(lb(), 0, 0.6))),
            width: iw * (0.94 + 0.06 * expoOut(prog(lb(), 0, 0.6))),
            height: ih * (0.94 + 0.06 * expoOut(prog(lb(), 0, 0.6))),
          }}
          uniforms={{
            iResolution: [iw, ih, 1],
            uImg: [1920, 1080],
            uReveal: () => prog(lb(), 0, 0.7),
            uProgress: () => cubicInOut(prog(lb(), 0.9, 3.1)) * 1.02,
            uInk: "#1a1210",
            uHot: ORANGE,
          }}
          images={{
            iChannel0: { src: betaPoster, coords: "pixels", filter: "linear", tile: "clamp" },
          }}
        />
      </View>
      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const b = gbeat(baseFrame + localFrame());
          const l = b - 62;
          withGlitchBands(cx, b, () => {
            const enter = expoOut(prog(l, 0, 0.6));
            const exit = expoIn(prog(l, 3.7, 4));
            const s = 0.94 + 0.06 * enter;
            cx.save();
            cx.globalAlpha *= 1 - exit;
            cx.save();
            cx.translate(960, cy);
            cx.scale(s, s);
            cx.translate(-960, -cy);
            drawCorners(cx, ix - 18, iy - 18, iw + 36, ih + 36, 22, BONE, 2);
            cx.restore();
            drawText(cx, "IMAGE", 150, 220, {
              family: DISPLAY,
              size: 120,
              spacing: -4,
              fill: BONE,
              opacity: prog(l, 0.2, 0.3),
            });
            drawLabel(cx, 154, 110, "02", ORANGE, 26, "start");
            drawLabel(cx, ix, iy + ih + 60, "BETA_POSTER.JPG · 2024", GREY, 18, "start");
            drawLabel(cx, ix + iw, iy + ih + 60, "DITHER → COLOR · ONE SKSL PASS", ORANGE, 18, "end");
            cx.restore();
          });
        }}
      />
    </AbsoluteFill>
  );
}

const VID_LEFT = { x: 150, y: 300, w: 790, h: 444 } as const;
const VID_RIGHT = { x: 980, y: 300, w: 790, h: 444 } as const;

function drawFilmHoles(cx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  cx.fillStyle = "#2d2a27";
  for (let i = 0; i < 22; i++) {
    const hx = x + 10 + (i * (w - 20)) / 21;
    drawRoundRectPath(cx, hx, y - 26, 14, 10, 2);
    cx.fill();
    drawRoundRectPath(cx, hx, y + h + 16, 14, 10, 2);
    cx.fill();
  }
}

export function VideoScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.video.from;
  const lb = () => gbeat(baseFrame + localFrame()) - 66;
  const enterL = () => expoOut(prog(lb(), 0, 0.7));
  const enterR = () => expoOut(prog(lb(), 0.5, 1.2));
  const exit = () => expoIn(prog(lb(), 5.75, 6));
  const keyed = () => lb() >= 4;

  return (
    <AbsoluteFill>
      <View
        style={{
          position: "absolute",
          left: VID_LEFT.x,
          top: VID_LEFT.y + (1 - enterL()) * 80,
          width: VID_LEFT.w,
          height: VID_LEFT.h,
          opacity: (1 - exit()) * enterL(),
          overflow: "hidden",
        }}
      >
        <Video src={leftClip} muted loop resizeMode="fill" style={{ width: VID_LEFT.w, height: VID_LEFT.h }} />
      </View>

      <View
        style={{
          position: "absolute",
          left: VID_RIGHT.x,
          top: VID_RIGHT.y + (1 - enterR()) * 80,
          width: VID_RIGHT.w,
          height: VID_RIGHT.h,
          opacity: enterR(),
          overflow: "hidden",
        }}
      >
        <If when={!keyed()}>
          {() => (
            <Video src={rightClip} muted loop resizeMode="fill" style={{ width: VID_RIGHT.w, height: VID_RIGHT.h }} />
          )}
        </If>
        <If when={keyed()}>
          {() => (
            <AbsoluteFill>
              <RuntimeShader
                source={TUNNEL_SKSL}
                width={WIDTH}
                height={HEIGHT}
                style={{
                  position: "absolute",
                  left: -VID_RIGHT.x,
                  top: -VID_RIGHT.y,
                  width: WIDTH,
                  height: HEIGHT,
                }}
                uniforms={{
                  iResolution: FULL_RES,
                  uT: () => gsec(baseFrame + localFrame()),
                  uSpeed: 3,
                  uGlow: 1,
                  uHot: ORANGE,
                  uBone: BONE,
                }}
              />
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: VID_RIGHT.w,
                  height: VID_RIGHT.h,
                  opacity: lb() < 4.25 ? (hash(lb() * 211) > 0.5 ? 1 : 0) : 1,
                }}
              >
                <RuntimeShader
                  source={KEY_SKSL}
                  width={VID_RIGHT.w}
                  height={VID_RIGHT.h}
                  uniforms={{
                    iResolution: [VID_RIGHT.w, VID_RIGHT.h, 1],
                    uImg: [1280, 720],
                    uHalftone: 0,
                    uCell: 9,
                    uAlpha: 1,
                    uInk: ORANGE,
                    uPaper: BONE,
                  }}
                  images={{
                    iChannel0: {
                      video: rightClip,
                      time: () => remEuclid(localFrame() / FPS, 7.99),
                      coords: "pixels",
                      filter: "linear",
                      tile: "clamp",
                    },
                  }}
                />
              </View>
            </AbsoluteFill>
          )}
        </If>
      </View>

      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const b = gbeat(baseFrame + localFrame());
          const l = b - 66;
          const sec = localFrame() / FPS;
          const eL = expoOut(prog(l, 0, 0.7));
          const eR = expoOut(prog(l, 0.5, 1.2));
          const ex = expoIn(prog(l, 5.75, 6));
          const isKeyed = l >= 4;
          const tc = timecode(sec + 28);
          const tc2 = timecode(sec + 246);

          withGlitchBands(cx, b, () => {
            cx.save();
            cx.globalAlpha *= 1 - ex;
            drawText(cx, "VIDEO", 150, 220, { family: DISPLAY, size: 120, spacing: -4, fill: BONE });
            drawLabel(cx, 154, 110, "03", ORANGE, 26, "start");
            cx.save();
            cx.globalAlpha *= eL;
            cx.translate(0, (1 - eL) * 80);
            drawFilmHoles(cx, VID_LEFT.x, VID_LEFT.y, VID_LEFT.w, VID_LEFT.h);
            drawLabel(cx, VID_LEFT.x, VID_LEFT.y + VID_LEFT.h + 70, `LEFT.MP4  ${tc}`, GREY, 18, "start");
            cx.restore();
            drawLabel(cx, 1770, 220, "DECODED BY FFMPEG · IN SYNC TO THE FRAME", GREY, 18, "end");
            cx.restore();

            cx.save();
            cx.globalAlpha *= eR;
            cx.translate(0, (1 - eR) * 80);
            drawFilmHoles(cx, VID_RIGHT.x, VID_RIGHT.y, VID_RIGHT.w, VID_RIGHT.h);
            drawLabel(cx, VID_RIGHT.x, VID_RIGHT.y + VID_RIGHT.h + 70, `RIGHT.MP4  ${tc2}`, GREY, 18, "start");
            if (isKeyed) {
              drawLabel(cx, VID_RIGHT.x + VID_RIGHT.w, VID_RIGHT.y + VID_RIGHT.h + 70, "CHROMA KEY · SKSL", ORANGE, 18, "end");
            }
            cx.restore();
          });
        }}
      />
    </AbsoluteFill>
  );
}

export function ShaderScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.shader.from;
  const lb = () => gbeat(baseFrame + localFrame()) - 72;
  const open = () => expoOut(prog(lb(), 0, 1));
  const exit = () => expoIn(prog(lb(), 7.7, 8));

  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: WIDTH,
        height: HEIGHT,
        opacity: 1 - exit(),
      }}
    >
      <View
        style={{
          position: "absolute",
          left: lerp(VID_RIGHT.x, 0, open()),
          top: lerp(VID_RIGHT.y, 0, open()),
          width: Math.max(1, lerp(VID_RIGHT.w, WIDTH, open())),
          height: Math.max(1, lerp(VID_RIGHT.h, HEIGHT, open())),
          overflow: "hidden",
        }}
      >
        <RuntimeShader
          source={TUNNEL_SKSL}
          width={WIDTH}
          height={HEIGHT}
          style={{
            position: "absolute",
            left: -lerp(VID_RIGHT.x, 0, open()),
            top: -lerp(VID_RIGHT.y, 0, open()),
            width: WIDTH,
            height: HEIGHT,
          }}
          uniforms={{
            iResolution: FULL_RES,
            uT: () => gsec(baseFrame + localFrame()),
            uSpeed: 3,
            uGlow: 1,
            uHot: ORANGE,
            uBone: BONE,
          }}
        />
      </View>

      <RuntimeShader
        source={KEY_SKSL}
        width={1280}
        height={720}
        style={{
          position: "absolute",
          left: lerp(VID_RIGHT.x, 860, open()),
          top: lerp(VID_RIGHT.y, 150, open()),
          width: lerp(VID_RIGHT.w, 1280, open()),
          height: lerp(VID_RIGHT.h, 720, open()),
        }}
        uniforms={{
          iResolution: [1280, 720, 1],
          uImg: [1280, 720],
          uHalftone: () => prog(lb(), 0.8, 1.6),
          uCell: 9,
          uAlpha: 1,
          uInk: ORANGE,
          uPaper: BONE,
        }}
        images={{
          iChannel0: {
            video: rightClip,
            time: () => remEuclid(localFrame() / FPS, 7.99),
            coords: "pixels",
            filter: "linear",
            tile: "clamp",
          },
        }}
      />

      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const b = gbeat(baseFrame + localFrame());
          const l = b - 72;
          withGlitchBands(cx, b, () => {
            const panel = prog(l, 1, 1.6);
            if (panel > 0.001) {
              cx.save();
              cx.globalAlpha *= panel;
              cx.save();
              cx.globalAlpha *= 0.72;
              cx.fillStyle = BG;
              cx.fillRect(120, 250, 720, 650);
              cx.restore();

              cx.save();
              cx.beginPath();
              cx.rect(120, 250, 720, 650);
              cx.clip();
              for (let i = 0; i < TUNNEL_SOURCE_LINES.length; i++) {
                const y = 300 + i * 26 - l * 40;
                if (y < 250 || y >= 900) continue;
                drawText(cx, TUNNEL_SOURCE_LINES[i].slice(0, 60), 150, y, {
                  family: MONO,
                  size: 17,
                  fill: "#d8d0c4",
                  opacity: 0.85,
                });
              }
              cx.restore();

              drawCorners(cx, 120, 250, 720, 650, 18, ORANGE, 2);
              drawLabel(cx, 140, 935, "TUNNEL.SKSL · RAYMARCHED · 80 STEPS/PIXEL", ORANGE, 18, "start");
              cx.restore();
            }

            const titleO = prog(l, 0.8, 0.9);
            if (titleO > 0.001) {
              const title = snap(l - 0.8);
              cx.save();
              cx.globalAlpha *= titleO;
              cx.translate(0, (1 - title) * 50);
              drawText(cx, "SHADER", 150, 220, { family: DISPLAY, size: 120, spacing: -4, fill: BONE });
              drawLabel(cx, 154, 110, "04", ORANGE, 26, "start");
              cx.restore();
            }

            const allO = prog(l, 4, 4.1);
            if (allO > 0.001) {
              const all = snap(l - 4);
              cx.save();
              cx.globalAlpha *= allO;
              cx.translate(0, (1 - all) * 60);
              cx.fillStyle = ORANGE;
              cx.fillRect(860, 850, 930, 120);
              drawText(cx, "ALL IN ONE FRAME.", 890, 940, { family: DISPLAY, size: 74, spacing: -2, fill: INK });
              cx.restore();
            }
          });
        }}
      />
    </View>
  );
}
