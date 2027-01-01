import { Canvas, View, type CanvasRenderingContext2D } from "nsh";
import { AbsoluteFill, Img, RuntimeShader, useCurrentFrame, Video } from "supermotion";

import fly0 from "./assets/fly_0.jpg";
import fly1 from "./assets/fly_1.jpg";
import fly2 from "./assets/fly_2.jpg";
import fly3 from "./assets/fly_3.jpg";
import fly4 from "./assets/fly_4.jpg";
import fly5 from "./assets/fly_5.jpg";
import fly6 from "./assets/fly_6.jpg";
import fly7 from "./assets/fly_7.jpg";
import fly8 from "./assets/fly_8.jpg";
import fly9 from "./assets/fly_9.jpg";
import frameSelf from "./assets/frame_self.jpg";
import previewCapture from "./assets/preview_capture.mp4";
import stripSelf from "./assets/strip_self.jpg";
import {
  BEAT,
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
  remEuclid,
  SCENE_WINDOWS,
  snap,
  soft,
  TOTAL_SECONDS,
  WIDTH,
} from "./beat";
import {
  BENCH_FFRAMES_CPU_S,
  BENCH_FFRAMES_LABEL,
  BENCH_FFRAMES_S,
  BENCH_NOTE,
  BENCH_REMOTION_LABEL,
  BENCH_REMOTION_S,
  CARD_BEATS,
  FRAMES,
  PROMPT_TEXT,
  RELEASE_LABEL,
  RENDER_SECONDS,
} from "./facts";
import { CONTOUR_SKSL, GRID_SKSL } from "./shaders";
import {
  type Anchor,
  BG,
  BONE,
  DIM,
  DISPLAY,
  drawCallout,
  drawLabel,
  drawRoundRectPath,
  drawSlam,
  drawText,
  EMBER,
  fontSpec,
  GREY,
  INK,
  measureRaw,
  MONO,
  ORANGE,
  PAPER,
  SERIF,
  thousands,
  withGlitchBands,
} from "./ui";

const FULL_RES: readonly [number, number, number] = [WIDTH, HEIGHT, 1];

const NODES_PER_FRAME = 3334;
const SCALE_COLS = 62;
const SCALE_ROWS = 54;
const SCALE_WORDS: readonly string[] = ["ff", "fx", "0x", "60", "rs", "gp", "sk", "vk", "mt", "tx"];

const PRECOMPUTED_WORDS: readonly string[] = Array.from({ length: NODES_PER_FRAME }, (_, i) => {
  const idx = Math.floor(hash(i) * SCALE_WORDS.length) % SCALE_WORDS.length;
  return SCALE_WORDS[idx];
});

export function ScaleScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.scale.from;

  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
      draw={(cx) => {
        const b = gbeat(baseFrame + localFrame());
        const lb = b - 80;
        withGlitchBands(cx, b, () => {
          if (lb >= 14) {
            const l = lb - 14;
            const a = snap(l);
            const v = prog(l, 0.5, 0.55);
            const sb = snap(l - 0.5);
            const out = prog(l, 1.55, 1.6);
            cx.save();
            cx.globalAlpha *= 1 - out;
            drawText(cx, "REMOTION", 960, 470 + (1 - a) * 40, {
              family: DISPLAY,
              size: 120,
              spacing: -3,
              fill: GREY,
              align: "middle",
            });
            drawText(cx, "vs", 960, 560, {
              family: SERIF,
              italic: true,
              size: 70,
              fill: BONE,
              align: "middle",
              opacity: v,
            });
            drawText(cx, "FFRAMES", 960, 690 + (1 - sb) * 40, {
              family: DISPLAY,
              size: 120,
              spacing: -3,
              fill: ORANGE,
              align: "middle",
              opacity: v,
            });
            cx.restore();
            return;
          }

          const l = lb - 4;
          if (l >= 0) {
            const fill = cubicInOut(prog(l, 0, 8));
            const x0 = 150;
            const y0 = 345;
            const dx = (1770 - x0) / SCALE_COLS;
            const dy = (900 - y0) / SCALE_ROWS;
            const exit = expoIn(prog(l, 9.6, 10));
            const stepFloor = Math.floor(lb * 4);
            const threshold = fill * 1.02;

            cx.save();
            cx.globalAlpha *= 1 - exit;
            cx.font = fontSpec(MONO, 13, 500, false);
            cx.textAlign = "left";
            cx.textBaseline = "alphabetic";

            let shown = 0;
            let lastColor = "";
            for (let i = 0; i < NODES_PER_FRAME; i++) {
              const c = i % SCALE_COLS;
              const r = Math.floor(i / SCALE_COLS);
              const key = (c / SCALE_COLS) * 0.7 + (r / SCALE_ROWS) * 0.3;
              if (key > threshold) continue;
              shown++;
              const h = hash(i * 1.37 + stepFloor);
              const fresh = threshold - key < 0.03;
              const color = fresh || h > 0.97 ? ORANGE : h > 0.55 ? "#b3aca2" : "#6b665f";
              if (color !== lastColor) {
                cx.fillStyle = color;
                lastColor = color;
              }
              cx.fillText(PRECOMPUTED_WORDS[i], x0 + c * dx, y0 + r * dy);
            }

            const count = Math.round((shown / NODES_PER_FRAME) * 100000);
            cx.fillStyle = BG;
            cx.fillRect(1010, 130, 760, 140);
            drawText(cx, thousands(count), 1770, 232, {
              family: DISPLAY,
              size: 110,
              spacing: -3,
              fill: BONE,
              align: "end",
            });
            drawLabel(cx, 1770, 290, "TEXT NODES TO RENDER", ORANGE, 20, "end");
            drawLabel(cx, 150, 940, `ONE FRAME = ${thousands(100000)} TEXT NODES  ×  300 FRAMES`, GREY, 20, "start");
            cx.restore();
          }

          const shrink = cubicInOut(prog(lb, 3, 4));
          const s = lerp(1, 0.28, shrink);
          cx.save();
          cx.translate(lerp(0, 150 - 150 * s, shrink), lerp(0, 34, shrink));
          cx.scale(s, s);
          drawSlam(cx, { x: 150, y: 440, text: "HOW", family: DISPLAY, size: 330, fill: BONE }, lb, -260, 0);
          drawSlam(cx, { x: 150, y: 760, text: "FAST?", family: DISPLAY, size: 330, fill: ORANGE }, lb - 1, 260, 0);
          cx.restore();
        });
      }}
    />
  );
}

const RACE_START = 2;
const RACE_BEATS = 12;
const RESULT_AT = 16;
const TABLE_AT = 22;
const SLOWEST_BENCH = Math.max(BENCH_REMOTION_S, BENCH_FFRAMES_S, 0.001);

export function BenchmarkScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.benchmark.from;
  const lb = () => gbeat(baseFrame + localFrame()) - 96;
  const showGrid = () => {
    const l = lb();
    return l < RESULT_AT || l >= TABLE_AT;
  };

  return (
    <AbsoluteFill>
      <If when={showGrid()}>
        {() => (
          <RuntimeShader
            source={GRID_SKSL}
            width={WIDTH}
            height={HEIGHT}
            uniforms={{
              iResolution: FULL_RES,
              iTime: () => localFrame() / FPS,
              uSpeed: 2,
              uHorizon: 0.62,
              uBright: 0.35,
              uInk: "#6f6a63",
              uHot: ORANGE,
            }}
          />
        )}
      </If>
      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const l = lb();
          if (l >= RESULT_AT && l < TABLE_AT) {
            const rl = l - RESULT_AT;
            const ratio = BENCH_REMOTION_S / Math.max(BENCH_FFRAMES_S, 0.001);
            const n = 1 + (ratio - 1) * expoOut(prog(rl, 0, 1.2));
            const s = 1 + (1 - expoOut(rl / 0.35)) * 0.15;
            const word = snap(rl - 1);
            const exit = expoIn(prog(rl, 5.7, 6));

            cx.save();
            cx.globalAlpha *= 1 - exit;
            cx.fillStyle = ORANGE;
            cx.fillRect(0, 0, WIDTH, HEIGHT);
            cx.save();
            cx.translate(150, 760);
            cx.scale(s, s);
            cx.translate(-150, -760);
            drawText(cx, `${n.toFixed(2)}×`, 130, 760, { family: DISPLAY, size: 480, spacing: -30, fill: INK });
            cx.restore();
            drawText(cx, "FASTER THAN REMOTION", 150, 900 + (1 - word) * 60, {
              family: DISPLAY,
              size: 120,
              spacing: -4,
              fill: INK,
              opacity: prog(rl, 1, 1.08),
            });
            drawText(cx, "SAME 100,000 TEXT NODES", 150, 170, {
              family: MONO,
              weight: 600,
              size: 22,
              spacing: 4,
              fill: INK,
            });
            drawText(cx, "COMPLETE MP4 · MEDIAN WALL CLOCK", 1770, 170, {
              family: MONO,
              weight: 600,
              size: 22,
              spacing: 4,
              fill: INK,
              align: "end",
            });
            cx.fillStyle = INK;
            cx.fillRect(150, 196, 1620, 3);
            cx.restore();
            return;
          }

          if (l < RESULT_AT) {
            const exit = expoIn(prog(l, 15.6, 16));
            const real = prog(l, RACE_START, RACE_START + RACE_BEATS) * SLOWEST_BENCH;
            const speedup = SLOWEST_BENCH / (RACE_BEATS * BEAT);
            const lanes: readonly (readonly [string, string, number, string, number])[] = [
              [BENCH_REMOTION_LABEL, "CHROME + REACT → H.264 MP4", BENCH_REMOTION_S, GREY, 470],
              [BENCH_FFRAMES_LABEL, "RUST + SKIA → H.264 MP4", BENCH_FFRAMES_S, ORANGE, 700],
            ];

            cx.save();
            cx.globalAlpha *= 1 - exit;
            drawSlam(cx, { x: 150, y: 250, text: "100,000 TEXT NODES", family: DISPLAY, size: 120, fill: BONE }, l, 0, 140);
            drawLabel(cx, 154, 310, "300 FRAMES · 3840×2160 · H.264 MP4 · SAME LAYOUT, SAME FONT", GREY, 20, "start");
            drawLabel(
              cx,
              1770,
              310,
              `TIME-LAPSE ×${speedup.toFixed(1)} · MEASURED WALL CLOCK`,
              ORANGE,
              20,
              "end",
              prog(l, RACE_START, RACE_START + 0.2),
            );

            for (let i = 0; i < lanes.length; i++) {
              const [name, sub, secs, color, y] = lanes[i];
              const o = prog(l, 0.6 + i * 0.3, 0.7 + i * 0.3);
              if (o <= 0.001) continue;
              const appear = snap(l - 0.6 - i * 0.3);
              const p = Math.min(1, real / Math.max(secs, 0.001));
              const done = p >= 1;
              const shown = Math.min(real, secs);
              const barW = Math.max(0.5, 1620 * p);
              const doneAt = RACE_START + (RACE_BEATS * secs) / SLOWEST_BENCH;
              const stamp = snap(l - doneAt);
              const flash = done ? Math.exp(-(l - doneAt) * 6) : 0;
              const framesDone = Math.floor(300 * p);

              cx.save();
              cx.globalAlpha *= o;
              cx.translate((1 - appear) * -120, 0);
              drawText(cx, name, 150, y, {
                family: DISPLAY,
                size: 58,
                spacing: -2,
                fill: i === 1 ? ORANGE : BONE,
              });
              drawText(cx, sub, 150, y + 34, { family: MONO, weight: 500, size: 18, spacing: 2.5, fill: GREY });
              cx.fillStyle = "#141312";
              cx.fillRect(150, y + 56, 1620, 64);
              cx.strokeStyle = "#2f2c29";
              cx.lineWidth = 1.5;
              cx.strokeRect(150, y + 56, 1620, 64);
              cx.fillStyle = color;
              cx.fillRect(150, y + 56, barW, 64);
              if (flash > 0.001) {
                cx.save();
                cx.globalAlpha *= flash * 0.6;
                cx.fillStyle = BONE;
                cx.fillRect(150, y + 56, 1620, 64);
                cx.restore();
              }
              drawText(cx, `${shown.toFixed(3)}s`, 1770, y, {
                family: MONO,
                weight: 600,
                size: 52,
                fill: done ? color : BONE,
                align: "end",
              });
              if (barW > 260) {
                drawText(cx, `${framesDone} / 300 FRAMES`, 170, y + 100, {
                  family: MONO,
                  weight: 600,
                  size: 22,
                  spacing: 2,
                  fill: INK,
                });
              }
              if (done) {
                drawText(cx, "DONE", 1750, y + 100 + (1 - stamp) * 20, {
                  family: MONO,
                  weight: 700,
                  size: 24,
                  spacing: 4,
                  fill: INK,
                  align: "end",
                });
              }
              cx.restore();
            }
            cx.restore();
            return;
          }

          const tl = l - TABLE_AT;
          const exit = expoIn(prog(tl, 9.6, 10));
          const rows: readonly (readonly [string, number, string])[] = [
            [BENCH_REMOTION_LABEL, BENCH_REMOTION_S, GREY],
            ["FFRAMES · CPU", BENCH_FFRAMES_CPU_S, BONE],
            [BENCH_FFRAMES_LABEL, BENCH_FFRAMES_S, ORANGE],
          ];
          cx.save();
          cx.globalAlpha *= 1 - exit;
          drawSlam(cx, { x: 150, y: 300, text: "THE NUMBERS", family: DISPLAY, size: 110, fill: BONE }, tl, 0, 120);
          drawLabel(cx, 1740, 400, "WALL CLOCK", GREY, 18, "end");
          for (let i = 0; i < rows.length; i++) {
            const [name, secs, color] = rows[i];
            const at = 0.3 + i * 0.5;
            const o = prog(tl, at, at + 0.08);
            if (o <= 0.001) continue;
            const s = snap(tl - at);
            const y = 520 + i * 130;
            cx.save();
            cx.globalAlpha *= o;
            cx.translate((1 - s) * 80, 0);
            cx.save();
            cx.globalAlpha *= 0.85;
            cx.fillStyle = "#0f0e0d";
            cx.fillRect(150, y - 70, 1620, 110);
            cx.restore();
            cx.strokeStyle = "#2f2c29";
            cx.lineWidth = 1.5;
            cx.strokeRect(150, y - 70, 1620, 110);
            cx.fillStyle = color;
            cx.fillRect(150, y - 70, 6, 110);
            drawText(cx, name, 190, y, { family: DISPLAY, size: 48, spacing: -1, fill: BONE });
            drawText(cx, `${secs.toFixed(3)} s`, 1740, y, {
              family: MONO,
              weight: 600,
              size: 48,
              fill: color,
              align: "end",
            });
            cx.restore();
          }
          drawLabel(cx, 154, 860, "RENDER + ENCODE + MP4", BONE, 18, "start");
          drawLabel(cx, 154, 900, BENCH_NOTE, GREY, 18, "start");
          drawLabel(cx, 154, 940, "REPRODUCE: RENDER-BENCH/VS-REMOTION IN THE FFRAMES REPO", ORANGE, 18, "start");
          cx.restore();
        }}
      />
    </AbsoluteFill>
  );
}

const PREVIEW_TAKEOVER = 16;
const PREVIEW_WIN = { x: 590, y: 262, w: 1180, h: 660.8 } as const;
const PREVIEW_KEYS: readonly (readonly [string, string])[] = [
  ["SPACE", "PLAY / PAUSE"],
  ["H  L", "SEEK A SECOND"],
  ["J  K", "STEP A FRAME"],
];
const TAKEOVER_ROWS: readonly (readonly [readonly (readonly [string, number])[], number, string, number])[] = [
  [[["NO", 16], ["BROWSER", 17]], 380, BONE, -1],
  [[["AT", 18], ["ALL", 19]], 690, ORANGE, 1],
  [[["ANYWHERE", 20]], 1000, BONE, -1],
];

export function PreviewScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.preview.from;
  const lb = () => gbeat(baseFrame + localFrame()) - 128;
  const full = () => expoOut(prog(lb(), PREVIEW_TAKEOVER, PREVIEW_TAKEOVER + 0.7));
  const enter = () => snap(lb() - 0.5);
  const exit = () => expoIn(prog(lb(), 31.5, 32));

  const winBox = () => {
    const f = full();
    const x = lerp(PREVIEW_WIN.x, 0, f);
    const y = lerp(PREVIEW_WIN.y, 0, f);
    const w = lerp(PREVIEW_WIN.w, WIDTH, f);
    const h = lerp(PREVIEW_WIN.h, 1075.2, f);
    const e = enter();
    const s = 0.9 + 0.1 * e;
    const cx0 = x + w / 2;
    const cy0 = y + h / 2;
    const dy = (1 - e) * 120;
    const sw = w * s;
    const sh = h * s;
    return {
      left: cx0 - sw / 2,
      top: cy0 + dy - sh / 2,
      width: sw,
      height: sh,
      radius: 14 * (1 - f) * s,
      f,
    };
  };

  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT, opacity: 1 - exit() }}>
      <RuntimeShader
        source={GRID_SKSL}
        width={WIDTH}
        height={HEIGHT}
        uniforms={{
          iResolution: FULL_RES,
          iTime: () => localFrame() / FPS,
          uSpeed: 1.5,
          uHorizon: 0.7,
          uBright: 0.3,
          uInk: "#6f6a63",
          uHot: ORANGE,
        }}
      />

      <View
        style={{
          position: "absolute",
          left: winBox().left,
          top: winBox().top,
          width: winBox().width,
          height: winBox().height,
          borderRadius: winBox().radius,
          overflow: "hidden",
          opacity: prog(lb(), 0.5, 0.6),
          borderWidth: winBox().f < 0.99 ? 1.5 : 0,
          borderColor: "#3d3a35",
          shadowColor: "#000000",
          shadowOpacity: 0.55 * (1 - winBox().f),
          shadowRadius: 36,
          shadowOffset: { width: 0, height: 18 },
        }}
      >
        <Video
          src={previewCapture}
          muted
          loop
          resizeMode="fill"
          style={{ width: "100%", height: "100%" }}
        />
      </View>

      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const b = gbeat(baseFrame + localFrame());
          const l = b - 128;
          withGlitchBands(cx, b, () => {
            const side = 1 - prog(l, PREVIEW_TAKEOVER - 0.2, PREVIEW_TAKEOVER + 0.1);
            const cmd = prog(l, 2, 2.4);

            if (side > 0.001) {
              cx.save();
              cx.globalAlpha *= side;
              drawSlam(cx, { x: 150, y: 205, text: "WATCH IT", family: DISPLAY, size: 110, fill: BONE }, l, 0, 150);
              drawSlam(cx, { x: 820, y: 205, text: "LIVE.", family: DISPLAY, size: 110, fill: ORANGE }, l - 1, 0, 150);

              if (cmd > 0.001) {
                cx.save();
                cx.globalAlpha *= cmd;
                drawText(cx, "NATIVE PREVIEW WINDOW", 150, 330, {
                  family: MONO,
                  weight: 500,
                  size: 20,
                  spacing: 3,
                  fill: GREY,
                });
                drawText(cx, "$", 150, 380, { family: MONO, weight: 600, size: 26, fill: ORANGE });
                drawText(cx, "cargo run -- preview", 180, 380, { family: MONO, weight: 500, size: 26, fill: BONE });
                drawText(cx, "GPU · WITH SOUND", 150, 440, {
                  family: MONO,
                  weight: 500,
                  size: 20,
                  spacing: 2,
                  fill: BONE,
                });
                drawText(cx, "NO BROWSER, NO BUNDLER", 150, 472, {
                  family: MONO,
                  weight: 500,
                  size: 20,
                  spacing: 2,
                  fill: BONE,
                });
                cx.restore();
              }

              for (let i = 0; i < PREVIEW_KEYS.length; i++) {
                const [key, what] = PREVIEW_KEYS[i];
                const at = 3 + i * 0.5;
                const o = prog(l, at, at + 0.1);
                if (o <= 0.001) continue;
                const k = snap(l - at);
                const ky = 560 + i * 78;
                cx.save();
                cx.globalAlpha *= o;
                cx.translate((1 - k) * -60, 0);
                drawRoundRectPath(cx, 150, ky - 38, 120, 54, 8);
                cx.fillStyle = "#161514";
                cx.fill();
                cx.save();
                cx.globalAlpha *= 0.5;
                cx.strokeStyle = BONE;
                cx.lineWidth = 1.5;
                cx.stroke();
                cx.restore();
                drawText(cx, key, 210, ky - 3, {
                  family: MONO,
                  weight: 600,
                  size: 20,
                  fill: BONE,
                  align: "middle",
                });
                drawText(cx, what, 290, ky - 3, {
                  family: MONO,
                  weight: 500,
                  size: 18,
                  spacing: 2,
                  fill: GREY,
                });
                cx.restore();
              }

              drawCallout(
                cx,
                PREVIEW_WIN.x + 720,
                PREVIEW_WIN.y + 12,
                PREVIEW_WIN.x + 720,
                170,
                "REAL-TIME, FRAME BY FRAME",
                ORANGE,
                prog(l, 6, 6.8),
              );
              drawCallout(
                cx,
                PREVIEW_WIN.x + 354,
                PREVIEW_WIN.y + 630,
                560,
                975,
                "PLAY · SEEK · LOOP · SCRUB",
                BONE,
                prog(l, 8, 8.8),
              );
              cx.restore();
            }

            if (l >= PREVIEW_TAKEOVER) {
              const tl = l - PREVIEW_TAKEOVER;
              const dim = prog(tl, 0, 0.5) * 0.6;
              cx.save();
              cx.globalAlpha *= dim;
              cx.fillStyle = "#050505";
              cx.fillRect(0, 0, WIDTH, HEIGHT);
              cx.restore();

              for (let i = 0; i < TAKEOVER_ROWS.length; i++) {
                const [words, y, color, dir] = TAKEOVER_ROWS[i];
                const first = words[0][1] - PREVIEW_TAKEOVER;
                const shown: string[] = [];
                for (let j = 0; j < words.length; j++) {
                  if (l >= words[j][1]) shown.push(words[j][0]);
                }
                if (shown.length === 0) continue;
                const drift = dir * Math.max(0, tl - first) * 34;
                const x = 60 + drift + (dir > 0 ? -140 : 0);
                drawSlam(
                  cx,
                  { x, y, text: shown.join(" "), family: DISPLAY, size: 330, fill: color },
                  tl - first,
                  0,
                  220,
                );
              }
            }
          });
        }}
      />
    </View>
  );
}

const AGENT_NODES: readonly string[] = ["WRITE", "TIMELINE", "INSPECT", "STRIP", "FRAME", "RENDER"];
const RING_X = 1370;
const RING_Y = 590;
const RING_R = 250;

type AgentCard =
  | { readonly kind: "lines"; readonly node: number; readonly command: string; readonly lines: readonly (readonly [string, string])[] }
  | { readonly kind: "image"; readonly node: number; readonly command: string; readonly imageKey: "strip" | "frame"; readonly aspect: number };

const AGENT_CARDS: readonly AgentCard[] = [
  {
    kind: "lines",
    node: 1,
    command: "cargo run -- timeline",
    lines: [
      ["1920x1080 @ 60 fps, 7650 frames (127.50s)", BONE],
      ["#0   PromptScene      0.00s..2.15s", GREY],
      ["#1   OriginScene      2.15s..16.70s", GREY],
      ["#2   CodeScene       16.70s..23.97s", GREY],
      ["#3   GpuScene        23.97s..27.60s", GREY],
      ["audio music.wav       0.000s..127.500s", ORANGE],
    ],
  },
  {
    kind: "lines",
    node: 2,
    command: "cargo run -- inspect",
    lines: [
      ["checked 540 frames: 13 findings", BONE],
      ["0 errors · 13 warnings: marquee rows and", GREY],
      ["type that overflows the canvas on purpose", GREY],
    ],
  },
  {
    kind: "image",
    node: 3,
    command: "cargo run -- strip all -n 30",
    imageKey: "strip",
    aspect: 1.887,
  },
  {
    kind: "image",
    node: 4,
    command: "cargo run -- frame Shader@2.7s",
    imageKey: "frame",
    aspect: 1.778,
  },
  {
    kind: "lines",
    node: 0,
    command: "cargo run -- audio analyze",
    lines: [
      ["integrated -14.1 LUFS, range 10.3 LU", BONE],
      ["true peak -1.2 dBTP, clipped samples 0", BONE],
      ["GpuScene        23.97s..27.60s   -13.0 LUFS", GREY],
      ["BenchmarkScene  45.78s..60.33s   -13.0 LUFS", GREY],
    ],
  },
  {
    kind: "lines",
    node: 5,
    command: "cargo run -- render --draft",
    lines: [
      ["out.mp4 frames 0..7650 (0.00s..127.50s)", GREY],
      ["960x540 in 5.3s", ORANGE],
    ],
  },
];

const LOCAL_CARD_BEATS: readonly number[] = CARD_BEATS.map((b) => b - 160);

function activeAgentCard(lb: number): number {
  let active = -1;
  for (let i = 0; i < LOCAL_CARD_BEATS.length; i++) {
    if (lb >= LOCAL_CARD_BEATS[i]) active = i;
  }
  return active;
}

export function AgentsScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.agents.from;
  const lb = () => gbeat(baseFrame + localFrame()) - 160;

  const activeImage = () => {
    const l = lb();
    if (l >= 40) return null;
    const idx = activeAgentCard(l);
    if (idx < 0) return null;
    const c = AGENT_CARDS[idx];
    if (c.kind !== "image") return null;
    const cl = l - LOCAL_CARD_BEATS[idx];
    const enter = snap(cl);
    const exit = expoIn(prog(l, 39.6, 40));
    const iw = 800 - 56;
    const ih = iw / c.aspect;
    return {
      src: c.imageKey === "strip" ? stripSelf : frameSelf,
      left: 150 + 28 + (1 - enter) * -80,
      top: 440 + 84,
      width: iw,
      height: ih,
      opacity: (1 - exit) * prog(cl, 0, 0.08) * prog(cl, 0.45, 0.6),
    };
  };

  return (
    <AbsoluteFill>
      <RuntimeShader
        source={CONTOUR_SKSL}
        width={WIDTH}
        height={HEIGHT}
        uniforms={{
          iResolution: FULL_RES,
          iTime: () => localFrame() / FPS,
          uWell: [RING_X / WIDTH, RING_Y / HEIGHT],
          uDepth: 0.9,
          uDensity: 20,
          uBright: () => 0.3 * prog(lb(), 0, 2),
          uInk: "#8a857c",
          uHot: ORANGE,
        }}
      />

      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const l = lb();
          if (l >= 40) {
            const cl = l - 40;
            const c = prog(cl, 3, 3.4);
            const collapse = expoIn(prog(cl, 7.3, 8));
            const s = 1 - collapse * 0.15;
            cx.save();
            cx.globalAlpha *= 1 - collapse;
            cx.translate(960, 540);
            cx.scale(s, s);
            cx.translate(-960, -540);
            drawSlam(cx, { x: 150, y: 470, text: "THIS VIDEO WAS", family: DISPLAY, size: 138, fill: BONE }, cl, 0, 160);
            drawSlam(cx, { x: 150, y: 630, text: "MADE BY AN AGENT.", family: DISPLAY, size: 138, fill: ORANGE }, cl - 1, 0, 160);
            drawText(cx, "in Rust, with fframes. No timeline editor was opened.", 156, 712, {
              family: SERIF,
              italic: true,
              size: 54,
              fill: BONE,
              opacity: c,
            });
            cx.restore();
            return;
          }

          const titleA = snap(l);
          const titleB = snap(l - 1.5);
          const exit = expoIn(prog(l, 39.6, 40));
          const active = activeAgentCard(l);
          const lit = active >= 0 ? AGENT_CARDS[active].node : -1;

          cx.save();
          cx.globalAlpha *= 1 - exit;

          const oA = prog(l, 0, 0.1);
          if (oA > 0.001) {
            cx.save();
            cx.globalAlpha *= oA;
            cx.translate(0, (1 - titleA) * 60);
            drawText(cx, "BUILT FOR THE", 150, 235, { family: DISPLAY, size: 110, spacing: -4, fill: BONE });
            cx.restore();
          }
          const oB = prog(l, 1.5, 1.6);
          if (oB > 0.001) {
            cx.save();
            cx.globalAlpha *= oB;
            cx.translate(0, (1 - titleB) * 60);
            drawText(cx, "AGENTIC LOOP.", 150, 345, { family: DISPLAY, size: 110, spacing: -4, fill: ORANGE });
            cx.restore();
          }

          const draw = cubicInOut(prog(l, 2, 5));
          const circ = Math.PI * 2 * RING_R;
          cx.save();
          cx.translate(RING_X, RING_Y);
          cx.rotate(-Math.PI / 2);
          cx.strokeStyle = GREY;
          cx.lineWidth = 1.5;
          cx.setLineDash([circ * draw, circ]);
          cx.beginPath();
          cx.arc(0, 0, RING_R, 0, Math.PI * 2);
          cx.stroke();
          cx.restore();

          cx.save();
          cx.globalAlpha *= draw;
          cx.strokeStyle = DIM;
          cx.lineWidth = 1;
          cx.setLineDash([4, 8]);
          cx.beginPath();
          cx.arc(RING_X, RING_Y, RING_R - 30, 0, Math.PI * 2);
          cx.stroke();
          cx.restore();

          if (l > 5) {
            for (let k = 0; k < 10; k++) {
              const t = (l - 5) / 8 - k * 0.008;
              const a = -Math.PI / 2 + t * Math.PI * 2;
              const x = RING_X + Math.cos(a) * RING_R;
              const y = RING_Y + Math.sin(a) * RING_R;
              const r = 7 - k * 0.5;
              cx.save();
              cx.globalAlpha *= 1 - k / 10;
              cx.fillStyle = ORANGE;
              cx.beginPath();
              cx.arc(x, y, r, 0, Math.PI * 2);
              cx.fill();
              cx.restore();
            }
          }

          for (let i = 0; i < AGENT_NODES.length; i++) {
            const name = AGENT_NODES[i];
            const a = -Math.PI / 2 + (i / AGENT_NODES.length) * Math.PI * 2;
            const x = RING_X + Math.cos(a) * RING_R;
            const y = RING_Y + Math.sin(a) * RING_R;
            const at = 2.5 + i * 0.4;
            const o = prog(l, at, at + 0.1);
            if (o <= 0.001) continue;
            const s = snap(l - at);
            const on = lit === i;
            const lx = RING_X + Math.cos(a) * (RING_R + 44);
            const ly = RING_Y + Math.sin(a) * (RING_R + 44) + 8;
            const align: Anchor = Math.cos(a) > 0.3 ? "start" : Math.cos(a) < -0.3 ? "end" : "middle";
            const size = 18 + (on ? 8 : 0);
            const sideLen = size * Math.max(0.05, s);
            cx.save();
            cx.globalAlpha *= o;
            cx.fillStyle = on ? ORANGE : BG;
            cx.fillRect(x - size / 2, y - size / 2, sideLen, sideLen);
            cx.strokeStyle = on ? ORANGE : BONE;
            cx.lineWidth = 2;
            cx.strokeRect(x - size / 2, y - size / 2, sideLen, sideLen);
            drawText(cx, name, lx, ly, {
              family: MONO,
              weight: 600,
              size: 22,
              spacing: 3,
              fill: on ? ORANGE : BONE,
              align,
            });
            cx.restore();
          }

          const center = prog(l, 4, 4.5);
          if (center > 0.001) {
            cx.save();
            cx.globalAlpha *= center;
            drawText(cx, "the agent", RING_X, RING_Y - 6, {
              family: SERIF,
              italic: true,
              size: 64,
              fill: BONE,
              align: "middle",
            });
            drawText(cx, "NEVER WATCHES A VIDEO", RING_X, RING_Y + 36, {
              family: MONO,
              weight: 500,
              size: 18,
              spacing: 3,
              fill: GREY,
              align: "middle",
            });
            cx.restore();
          }

          if (active >= 0) {
            const c = AGENT_CARDS[active];
            const cl = l - LOCAL_CARD_BEATS[active];
            const x = 150;
            const y = 440;
            const w = 800;
            const enter = snap(cl);
            const typed = Math.min(c.command.length, Math.max(0, Math.floor((cl / 0.5) * c.command.length)));
            const command = c.command.slice(0, typed);
            const h = c.kind === "lines" ? 90 + c.lines.length * 36 + 20 : 84 + (w - 56) / c.aspect + 28;
            const cardO = prog(cl, 0, 0.08);

            if (cardO > 0.001) {
              cx.save();
              cx.globalAlpha *= cardO;
              cx.translate((1 - enter) * -80, 0);
              cx.save();
              cx.globalAlpha *= 0.92;
              cx.fillStyle = "#0e0d0c";
              cx.fillRect(x, y, w, h);
              cx.restore();
              cx.strokeStyle = "#3d3a35";
              cx.lineWidth = 1.5;
              cx.strokeRect(x, y, w, h);
              cx.fillStyle = ORANGE;
              cx.fillRect(x, y, 4, h);
              drawText(cx, "$", x + 28, y + 52, { family: MONO, weight: 600, size: 25, fill: ORANGE });
              drawText(cx, command, x + 58, y + 52, { family: MONO, weight: 500, size: 25, fill: BONE });
              cx.fillStyle = "#3d3a35";
              cx.fillRect(x + 28, y + 70, w - 56, 1);

              if (c.kind === "lines") {
                for (let i = 0; i < c.lines.length; i++) {
                  const [text, color] = c.lines[i];
                  const lo = prog(cl, 0.5 + i * 0.08, 0.55 + i * 0.08);
                  drawText(cx, text, x + 28, y + 110 + i * 36, {
                    family: MONO,
                    weight: 500,
                    size: 23,
                    fill: color,
                    opacity: lo,
                  });
                }
              }
              cx.restore();
            }
          } else {
            const pl = l - 6;
            if (pl >= 0) {
              const typed = Math.min(PROMPT_TEXT.length, Math.max(0, Math.floor((pl / 3) * PROMPT_TEXT.length)));
              const shown = PROMPT_TEXT.slice(0, typed);
              const first = shown.length > 33 ? shown.slice(0, 33) : shown;
              const second = shown.length > 33 ? shown.slice(33) : "";
              const enter = snap(pl);
              const po = prog(pl, 0, 0.1);
              if (po > 0.001) {
                cx.save();
                cx.globalAlpha *= po;
                cx.translate((1 - enter) * -80, 0);
                drawText(cx, "IT STARTS WITH A PROMPT", 150, 480, {
                  family: MONO,
                  weight: 500,
                  size: 20,
                  spacing: 3,
                  fill: GREY,
                });
                cx.save();
                cx.globalAlpha *= 0.92;
                cx.fillStyle = "#0e0d0c";
                cx.fillRect(150, 510, 800, 150);
                cx.restore();
                cx.strokeStyle = ORANGE;
                cx.lineWidth = 2;
                cx.strokeRect(150, 510, 800, 150);
                drawText(cx, "›", 180, 572, { family: MONO, weight: 600, size: 32, fill: ORANGE });
                drawText(cx, first, 220, 572, { family: MONO, weight: 500, size: 32, fill: BONE });
                drawText(cx, second, 220, 620, { family: MONO, weight: 500, size: 32, fill: BONE });
                cx.restore();
              }
            }
          }

          cx.restore();
        }}
      />

      <If when={activeImage() !== null}>
        {() => (
          <View
            style={{
              position: "absolute",
              left: activeImage()?.left ?? 0,
              top: activeImage()?.top ?? 0,
              width: activeImage()?.width ?? 0,
              height: activeImage()?.height ?? 0,
              opacity: activeImage()?.opacity ?? 0,
            }}
          >
            <Img
              src={activeImage()?.src ?? stripSelf}
              style={{ width: "100%", height: "100%", objectFit: "fill" }}
            />
          </View>
        )}
      </If>
    </AbsoluteFill>
  );
}

const FLY_IMAGES: readonly string[] = [fly0, fly1, fly2, fly3, fly4, fly5, fly6, fly7, fly8, fly9];
const FLY_INDICES: readonly number[] = Array.from({ length: 14 }, (_, k) => k);

export function RenderScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.render.from;
  const lb = () => gbeat(baseFrame + localFrame()) - 208;
  const exit = () => expoIn(prog(lb(), 15.7, 16));

  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT, opacity: 1 - exit() }}>
      <RuntimeShader
        source={GRID_SKSL}
        width={WIDTH}
        height={HEIGHT}
        uniforms={{
          iResolution: FULL_RES,
          iTime: () => localFrame() / FPS,
          uSpeed: 6,
          uHorizon: 0.5,
          uBright: () => 0.9 + pulse(lb(), 6) * 0.4,
          uInk: "#6f6a63",
          uHot: ORANGE,
        }}
      />

      <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}>
        {FLY_INDICES.map((k) => {
          const lane = k % FLY_IMAGES.length;
          const side = k % 2 === 0 ? -1 : 1;
          const xw = side * (620 + hash(k * 3.1) * 520);
          const yw = -330 + hash(k * 7.7) * 300;
          const card = () => {
            const l = lb();
            const t = l * BEAT;
            const phase = remEuclid(t * 0.45 + k / 14, 1);
            const z = lerp(7, 0.35, phase);
            const x = 960 + xw / z;
            const y = 540 + yw / z;
            const w = 520 / z;
            const h = (w * 9) / 16;
            const o = prog(phase, 0, 0.2) * (1 - prog(phase, 0.85, 1)) * prog(l, 0, 0.3);
            return { left: x - w / 2, top: y - h / 2, width: w, height: h, opacity: o, zIndex: Math.round((10 - z) * 1000) };
          };
          return (
            <View
              style={{
                position: "absolute",
                left: card().left,
                top: card().top,
                width: card().width,
                height: card().height,
                opacity: card().opacity,
                zIndex: card().zIndex,
                borderWidth: 1,
                borderColor: "rgba(236, 232, 225, 0.35)",
              }}
            >
              <Img
                src={FLY_IMAGES[lane]}
                style={{ width: "100%", height: "100%", objectFit: "fill" }}
              />
            </View>
          );
        })}
      </View>

      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const l = lb();
          const grad = cx.createLinearGradient(0, 600, 0, 1080);
          grad.addColorStop(0, "rgba(11, 11, 11, 0)");
          grad.addColorStop(1, "rgba(11, 11, 11, 0.9)");
          cx.fillStyle = grad;
          cx.fillRect(0, 600, WIDTH, 480);

          const titleW = measureRaw(cx, DISPLAY, 120, 400, false, "THIS VIDEO.") - 44;
          const count = Math.round(FRAMES * expoOut(prog(l, 0, 3)));
          const secs = RENDER_SECONDS * expoOut(prog(l, 4, 6));
          const a = snap(l);
          const b = snap(l - 4);
          const realtime = RENDER_SECONDS > 0 ? TOTAL_SECONDS / RENDER_SECONDS : 0;
          const c = prog(l, 8, 8.3);

          const titleO = prog(l, 0.5, 0.6);
          if (titleO > 0.001) {
            cx.save();
            cx.globalAlpha *= titleO;
            cx.translate((1 - snap(l - 0.5)) * -200, 0);
            cx.fillStyle = ORANGE;
            cx.fillRect(120, 120, titleW + 60, 150);
            drawText(cx, "THIS VIDEO.", 150, 232, { family: DISPLAY, size: 120, spacing: -4, fill: INK });
            cx.restore();
          }

          const oA = prog(l, 0, 0.08);
          if (oA > 0.001) {
            cx.save();
            cx.globalAlpha *= oA;
            cx.translate(0, (1 - a) * 70);
            drawText(cx, thousands(count), 150, 820, { family: DISPLAY, size: 190, spacing: -8, fill: BONE });
            drawText(cx, "FRAMES · 1920×1080 · 60 FPS", 160, 880, {
              family: MONO,
              weight: 600,
              size: 30,
              spacing: 6,
              fill: BONE,
            });
            cx.restore();
          }

          const oB = prog(l, 4, 4.08);
          if (oB > 0.001) {
            cx.save();
            cx.globalAlpha *= oB;
            cx.translate(0, (1 - b) * 70);
            drawText(cx, `${secs.toFixed(1)}s`, 1770, 820, {
              family: DISPLAY,
              size: 190,
              spacing: -8,
              fill: ORANGE,
              align: "end",
            });
            drawText(cx, "TO RENDER · SKIA ON METAL", 1770, 880, {
              family: MONO,
              weight: 600,
              size: 30,
              spacing: 6,
              fill: BONE,
              align: "end",
            });
            cx.restore();
          }

          if (c > 0.001) {
            cx.save();
            cx.globalAlpha *= c;
            cx.fillStyle = ORANGE;
            cx.fillRect(1330, 170, 440, 64);
            drawText(cx, `${realtime.toFixed(1)}× REAL TIME`, 1550, 214, {
              family: MONO,
              weight: 700,
              size: 30,
              spacing: 3,
              fill: INK,
              align: "middle",
            });
            cx.restore();
          }
        }}
      />
    </View>
  );
}

const RECAP_WORDS: readonly string[] = ["TEXT", "IMAGES", "VIDEO", "SHADERS", "AUDIO", "GPU", "EFFECTS", "AGENTS"];

export function RecapScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.recap.from;

  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
      draw={(cx) => {
        const b = gbeat(baseFrame + localFrame());
        const lb = b - 224;
        withGlitchBands(cx, b, () => {
          const i = Math.floor(Math.max(0, lb));
          const local = lb - i;
          if (i < RECAP_WORDS.length) {
            const mod = i % 3;
            const bg = mod === 0 ? ORANGE : mod === 1 ? BG : PAPER;
            const fg = mod === 1 ? BONE : INK;
            const punch = 1 + (1 - expoOut(local / 0.4)) * 0.12;
            const n = String(i + 1).padStart(2, "0");

            cx.fillStyle = bg;
            cx.fillRect(0, 0, WIDTH, HEIGHT);
            cx.save();
            cx.translate(960, 560);
            cx.scale(punch, punch);
            cx.translate(-960, -560);
            drawText(cx, RECAP_WORDS[i], 960, 690, {
              family: DISPLAY,
              size: 360,
              spacing: -16,
              fill: fg,
              align: "middle",
            });
            cx.restore();
            drawText(cx, n, 150, 200, { family: MONO, weight: 600, size: 30, spacing: 6, fill: fg });
            drawText(cx, "/ 08", 1770, 200, {
              family: MONO,
              weight: 600,
              size: 30,
              spacing: 6,
              fill: fg,
              align: "end",
            });
            return;
          }

          const l = lb - 8;
          const exit = expoIn(prog(l, 3.7, 4));
          cx.save();
          cx.globalAlpha *= 1 - exit;
          cx.fillStyle = BG;
          cx.fillRect(0, 0, WIDTH, HEIGHT);
          drawSlam(cx, { x: 960, y: 520, text: "ALL OF IT.", family: DISPLAY, size: 220, fill: BONE, align: "middle" }, l, 0, 170);
          drawSlam(
            cx,
            { x: 960, y: 760, text: "in Rust.", family: SERIF, size: 220, fill: ORANGE, align: "middle", italic: true },
            l - 2,
            0,
            170,
          );
          cx.restore();
        });
      }}
    />
  );
}

const DONE_COMMAND = "cargo fframes new my-video";

export function DoneScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.done.from;

  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
      draw={(cx) => {
        const lb = gbeat(baseFrame + localFrame()) - 236;
        const n = DONE_COMMAND.length;
        const typed = Math.floor(prog(lb, 0.2, 3.2) * n);
        const shown = DONE_COMMAND.slice(0, typed);
        const adv = 40 * 0.6;
        const x0 = 960 - ((n + 2) * adv) / 2;
        const caretX = x0 + (2 + typed) * adv;
        const caretOn = (typed >= n && fract(lb * 2) > 0.5) || typed < n;

        cx.fillStyle = "#050505";
        cx.fillRect(0, 0, WIDTH, HEIGHT);
        drawText(cx, "$", x0, 555, { family: MONO, weight: 600, size: 40, fill: ORANGE });
        drawText(cx, shown, x0 + 2 * adv, 555, { family: MONO, weight: 500, size: 40, fill: BONE });
        if (caretOn) {
          cx.fillStyle = ORANGE;
          cx.fillRect(caretX + 2, 522, 20, 44);
        }
      }}
    />
  );
}

const OUTRO_CMDS: readonly (readonly [string, string])[] = [
  ["npx skills add https://fframes.studio", "WITH YOUR CODING AGENT"],
  ["cargo fframes new my-video", "OR BY HAND"],
];

const ECHO_COLORS: readonly string[] = [ORANGE, "#c4531c", EMBER];

export function OutroScene() {
  const localFrame = useCurrentFrame();
  const baseFrame = SCENE_WINDOWS.outro.from;
  const lb = () => gbeat(baseFrame + localFrame()) - 240;

  return (
    <AbsoluteFill>
      <RuntimeShader
        source={CONTOUR_SKSL}
        width={WIDTH}
        height={HEIGHT}
        uniforms={{
          iResolution: FULL_RES,
          iTime: () => localFrame() / FPS,
          uWell: [0.5, 0.47],
          uDepth: 1.1,
          uDensity: 18,
          uBright: () => 0.25 + 0.5 * (1 - expoOut(prog(lb(), 0, 6))),
          uInk: "#8a857c",
          uHot: ORANGE,
        }}
      />
      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => {
          const gf = baseFrame + localFrame();
          const l = gbeat(gf) - 240;
          const tEnd = TOTAL_SECONDS - gsec(gf);
          const fadeOut = prog(1.6 - tEnd, 0, 1.6);
          const flash = Math.exp(-l * 9);

          const wordSize = 300;
          const w = measureRaw(cx, SERIF, wordSize, 400, true, "fframes");
          const fw = measureRaw(cx, SERIF, wordSize, 400, true, "f");
          const trail = 3;
          const step = fw * 0.78;
          const total = w + step * trail;
          const x0 = 960 - total / 2 + step * trail;
          const y = 520;
          const wordIn = dampSpring(l * BEAT, 260, 20);
          const wordS = 1 + (1 - expoOut(l / 0.5)) * 0.25;

          cx.save();
          cx.globalAlpha *= 1 - fadeOut;

          for (let k = 2; k >= 0; k--) {
            const s = soft(l - 0.5 - k * 0.5);
            const dx = -step * (k + 1) * s;
            const o = Math.max(0, Math.min(1, s)) * (1 - k * 0.18);
            drawText(cx, "f", x0 + dx, y, {
              family: SERIF,
              italic: true,
              size: wordSize,
              fill: ECHO_COLORS[k],
              opacity: o,
            });
          }

          cx.save();
          cx.globalAlpha *= Math.min(1, Math.max(0, wordIn));
          cx.translate(960, y);
          cx.scale(wordS, wordS);
          cx.translate(-960, -y);
          drawText(cx, "fframes", x0, y, { family: SERIF, italic: true, size: wordSize, fill: BONE });
          cx.restore();

          const tag = prog(l, 4, 4.6);
          drawText(cx, RELEASE_LABEL, 1470, 265, {
            family: MONO,
            weight: 500,
            size: 28,
            spacing: 2,
            fill: GREY,
            align: "end",
            opacity: tag,
          });
          drawText(cx, "video vibe coding framework that is actually fast", 960, 590, {
            family: MONO,
            weight: 500,
            size: 30,
            spacing: 2,
            fill: BONE,
            align: "middle",
            opacity: tag,
          });

          for (let i = 0; i < OUTRO_CMDS.length; i++) {
            const [cmd, note] = OUTRO_CMDS[i];
            const at = 8 + i;
            const o = prog(l, at, at + 0.1);
            if (o <= 0.001) continue;
            const s = snap(l - at);
            const cy = 760 + i * 78;
            cx.save();
            cx.globalAlpha *= o;
            cx.translate(0, (1 - s) * 30);
            cx.save();
            cx.globalAlpha *= 0.9;
            cx.fillStyle = "#0f0e0d";
            cx.fillRect(400, cy - 44, 1120, 62);
            cx.restore();
            cx.strokeStyle = "#3d3a35";
            cx.lineWidth = 1.5;
            cx.strokeRect(400, cy - 44, 1120, 62);
            drawText(cx, "$", 428, cy, { family: MONO, weight: 600, size: 26, fill: ORANGE });
            drawText(cx, cmd, 458, cy, { family: MONO, weight: 500, size: 26, fill: BONE });
            drawText(cx, note, 1500, cy, {
              family: MONO,
              weight: 500,
              size: 15,
              spacing: 2,
              fill: GREY,
              align: "end",
            });
            cx.restore();
          }

          drawText(cx, "GITHUB.COM/DMTRKOVALENKO/FFRAMES", 960, 990, {
            family: MONO,
            weight: 600,
            size: 26,
            spacing: 3,
            fill: ORANGE,
            align: "middle",
            opacity: prog(l, 12, 12.5),
          });
          cx.restore();

          if (flash > 0.001) {
            cx.save();
            cx.globalAlpha = flash;
            cx.fillStyle = BONE;
            cx.fillRect(0, 0, WIDTH, HEIGHT);
            cx.restore();
          }
          if (fadeOut > 0.001) {
            cx.save();
            cx.globalAlpha = fadeOut;
            cx.fillStyle = "#000000";
            cx.fillRect(0, 0, WIDTH, HEIGHT);
            cx.restore();
          }
        }}
      />
    </AbsoluteFill>
  );
}
