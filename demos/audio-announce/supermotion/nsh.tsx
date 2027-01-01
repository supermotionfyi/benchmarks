import { Canvas, mount, signal, View } from "nsh";
import {
  Audio,
  Composition,
  Img,
  Loop,
  Path,
  Video,
  cancelRender,
  continueRender,
  delayRender,
  loadFontFile,
  readGzipText,
  useAudioData,
  useCurrentFrame,
  type AudioData,
  type PathCurve,
  type PathData,
} from "supermotion";
import background from "./assets/background.png";
import avatar from "./assets/transparent.mov";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const FRAMES = 1418;

const AUDIO = "assets/audio.m4a";
const FONT_FILE = "assets/JetBrainsMono-Regular.ttf";
const SUBTITLE_FILE = "assets/subtitles.vtt.gz";

const AVATAR = { x: 80, y: 100, size: 300, frames: 137 };
const GLOW = { color: "#a71e91", stroke: "#ff208b", blur: 36.6, strokeWidth: 1 };
const SUBTITLE = { x: 450, y: 170, width: 1400, size: 120, lineHeight: 1.2, xHeightRatio: 0.55 };
const MONO_ADVANCE = 0.6;

const BANDS = 64;
const SMOOTH_FRAMES = 4;
const WAVE_CAP = 600;
const LOW_HZ = 40;
const HIGH_HZ = 11025;
const LOW_SPLIT_HZ = 200;
const LOW_BAND_GAIN = 6;
const WAVE_GAIN = 2000;
const WAVE_LAYERS = [
  { stride: 1, span: WIDTH, gain: WAVE_GAIN, fill: "#4C20A8" },
  { stride: 2, span: WIDTH, gain: WAVE_GAIN / 3, fill: "#9370DB" },
  { stride: 3, span: WIDTH, gain: WAVE_GAIN, fill: "#db2777" },
  { stride: -6, span: WIDTH * 1.25, gain: WAVE_GAIN, fill: "#ea580c" },
] as const;

const BAND_GAIN: number[] = [];
for (let band = 0; band < BANDS; band++) {
  const centre = LOW_HZ * Math.pow(HIGH_HZ / LOW_HZ, (band + 0.5) / BANDS);
  BAND_GAIN.push(1 + LOW_BAND_GAIN * Math.max(0, 1 - centre / LOW_SPLIT_HZ));
}

function lifted(bands: readonly number[], band: number): number {
  return Math.min(1, bands[band] * BAND_GAIN[band]);
}

type Cue = { startMs: number; endMs: number; text: string };

function milliseconds(stamp: string): number {
  const [main, fraction = ""] = stamp.split(/[.,]/);
  const parts = main.split(":").map(Number);
  const seconds = (parts.pop() ?? 0) + (Number(`0.${fraction}`) || 0);
  return Math.round(((parts.pop() ?? 0) * 60 + (parts.pop() ?? 0) * 3600 + seconds) * 1000);
}

function parseCues(vtt: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of vtt.split(/\r?\n\s*\r?\n/)) {
    const lines = block.split(/\r?\n/);
    const timing = lines.findIndex((line) => line.includes("-->"));
    if (timing < 0) continue;
    const [start, end] = lines[timing].split("-->").map((part) => part.trim().split(/\s+/)[0]);
    const text = lines.slice(timing + 1).join("\n").trim();
    cues.push({ startMs: milliseconds(start), endMs: milliseconds(end), text });
  }
  return cues;
}

function cueAt(cues: Cue[], ms: number): Cue | null {
  for (let index = cues.length - 1; index >= 0; index--) {
    const cue = cues[index];
    if (cue.startMs <= ms && ms <= cue.endMs) return cue;
  }
  return null;
}

function wrapLines(text: string, maxWidth: number, charWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let words: string[] = [];
    let width = 0;
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const wordWidth = word.length * charWidth;
      const separator = width === 0 ? 0 : charWidth;
      if (width + separator + wordWidth > maxWidth && words.length > 0) {
        lines.push(words.join(" "));
        words = [word];
        width = wordWidth;
      } else {
        width += separator + wordWidth;
        words.push(word);
      }
    }
    if (words.length > 0) lines.push(words.join(" "));
  }
  return lines;
}

function controlPoints(points: number[]): [number[], number[]] {
  const n = points.length - 1;
  const p1 = new Array<number>(n + 1).fill(0);
  const p2 = new Array<number>(n + 1).fill(0);
  const a = new Array<number>(n + 1).fill(0);
  const b = new Array<number>(n + 1).fill(0);
  const c = new Array<number>(n + 1).fill(0);
  const r = new Array<number>(n + 1).fill(0);
  a[0] = 0;
  b[0] = 2;
  c[0] = 1;
  r[0] = points[0] + 2 * points[1];
  for (let i = 1; i < n; i++) {
    a[i] = 1;
    b[i] = 4;
    c[i] = 1;
    r[i] = 4 * points[i] + 2 * points[i + 1];
  }
  a[n - 1] = 2;
  b[n - 1] = 7;
  c[n - 1] = 0;
  r[n - 1] = 8 * points[n - 1] + points[n];
  for (let i = 1; i < n; i++) {
    const m = a[i] / b[i - 1];
    b[i] -= m * c[i - 1];
    r[i] -= m * r[i - 1];
  }
  for (let i = n - 1; i >= 0; i--) {
    p1[i] = (r[i] - c[i] * p1[i + 1]) / b[i];
  }
  for (let i = 0; i < n - 1; i++) {
    p2[i] = 2 * points[i + 1] - p1[i + 1];
  }
  p2[n - 1] = (points[n] + p1[n - 1]) / 2;
  return [p1, p2];
}

function sampledLevels(data: () => AudioData, at: number): number[] {
  const levels = new Array<number>(BANDS);
  const bands = data().at(at).bands;
  for (let band = 0; band < BANDS; band++) levels[band] = lifted(bands, band);
  return levels;
}

function averagedBands(data: () => AudioData, frame: number): number[] {
  const span = SMOOTH_FRAMES * 2;
  if (frame < span + 1) return sampledLevels(data, frame);
  const sum = new Array<number>(BANDS).fill(0);
  for (let at = frame - SMOOTH_FRAMES; at < frame + SMOOTH_FRAMES; at++) {
    const bands = data().at(at).bands;
    for (let band = 0; band < BANDS; band++) sum[band] += lifted(bands, band) / span;
  }
  return sum;
}

function sampledBands(bands: number[], stride: number): number[] {
  const step = Math.abs(stride);
  const picked: number[] = [];
  for (let index = 0; index < bands.length; index += step) {
    picked.push(stride > 0 ? bands[index] : bands[bands.length - 1 - index]);
  }
  return picked;
}

function wavePath(bands: number[], gain: number, span: number): PathData {
  const heights = [0];
  for (const level of bands) heights.push(Math.min(level * gain, WAVE_CAP));
  heights.push(0);
  const xStep = span / (heights.length - 1);
  const xs = heights.map((_, index) => index * xStep);
  const ys = heights.map((height) => HEIGHT - height);
  const [x1, x2] = controlPoints(xs);
  const [y1, y2] = controlPoints(ys);
  const curves: PathCurve[] = [];
  for (let index = 1; index < heights.length; index++) {
    const before = index - 1;
    curves.push([x1[before], y1[before], x2[before], y2[before], xs[index], ys[index]]);
  }
  return [{ x: xs[0], y: ys[0], curves, closed: true }];
}

function Background() {
  return <Img src={background} style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }} />;
}

function GlowingSubtitles() {
  const frame = useCurrentFrame();
  const family = loadFontFile(FONT_FILE);
  const cues = signal<Cue[] | null>(null);
  const handle = delayRender("subtitles.vtt");
  readGzipText(SUBTITLE_FILE).then(
    (text) => {
      cues.set(parseCues(text));
      continueRender(handle);
    },
    (reason: unknown) => cancelRender(reason instanceof Error ? reason.message : String(reason)),
  );
  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
      draw={(cx) => {
        const loaded = cues();
        if (loaded === null) return;
        const cue = cueAt(loaded, Math.floor((frame() * 1000) / FPS));
        if (cue === null) return;
        const charWidth = SUBTITLE.size * MONO_ADVANCE;
        const linePitch = SUBTITLE.size * SUBTITLE.lineHeight;
        const firstBaseline = SUBTITLE.y + SUBTITLE.size * (SUBTITLE.xHeightRatio / 2);
        cx.font = `${SUBTITLE.size}px ${family()}`;
        cx.textAlign = "left";
        cx.textBaseline = "alphabetic";
        cx.lineWidth = GLOW.strokeWidth;
        cx.strokeStyle = GLOW.stroke;
        cx.fillStyle = "#ffffff";
        wrapLines(cue.text, SUBTITLE.width, charWidth).forEach((line, index) => {
          const y = firstBaseline + index * linePitch;
          cx.shadowColor = GLOW.color;
          cx.shadowBlur = GLOW.blur;
          cx.fillText(line, SUBTITLE.x, y);
          cx.shadowColor = "rgba(0,0,0,0)";
          cx.strokeText(line, SUBTITLE.x, y);
        });
      }}
    />
  );
}

function GlowingAvatar() {
  return (
    <View
      style={{
        position: "absolute",
        left: AVATAR.x,
        top: AVATAR.y,
        width: AVATAR.size,
        height: AVATAR.size,
        filter: `drop-shadow(0 0 ${GLOW.blur}px ${GLOW.color})`,
      }}
    >
      <Loop durationInFrames={AVATAR.frames} layout="none">
        <Video src={avatar} muted resizeMode="fill" style={{ width: AVATAR.size, height: AVATAR.size }} />
      </Loop>
    </View>
  );
}

function FrequencyWaves() {
  const frame = useCurrentFrame();
  const data = useAudioData(AUDIO, { bands: BANDS });
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT, opacity: 0.5 }}>
      {WAVE_LAYERS.map((layer) => (
        <Path
          key={layer.fill}
          d={() => wavePath(sampledBands(averagedBands(data, frame()), layer.stride), layer.gain, layer.span)}
          fill={layer.fill}
          stroke="#ffffff"
          strokeWidth={6}
          cap="butt"
          join="miter"
        />
      ))}
    </View>
  );
}

function AudioAnnounce() {
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}>
      <Audio src={AUDIO} />
      <Background />
      <GlowingSubtitles />
      <GlowingAvatar />
      <FrequencyWaves />
    </View>
  );
}

mount(() => (
  <Composition id="audio-announce" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={FRAMES} component={AudioAnnounce} />
));
