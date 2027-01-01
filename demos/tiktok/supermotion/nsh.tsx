import { Canvas, mount, signal, View } from "nsh";
import {
  Audio,
  Composition,
  Img,
  cancelRender,
  continueRender,
  delayRender,
  loadFontFile,
  readGzipText,
  useAudioData,
  useCurrentFrame,
} from "supermotion";
import goose from "./assets/goose2.png";
import { BANDS, BINS, averagedLevels, centerLow, spectrumBins, spreadLeak } from "./spectrum";

const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 60;
const FRAMES = 3070;

const AUDIO = "assets/thought.mp3";
const FONT_FILE = "assets/JetBrainsMono-Regular.ttf";
const SUBTITLE_FILE = "assets/thought.vtt.gz";

const BAR = { size: 30, pitch: 50, x: 150, y: 300, min: 30, max: 400, radius: 15, gain: 2000 };
const SUBTITLE = { x: 40, width: 1000, size: 100, lineHeight: 1.2, top: 0.34 };
const MONO_ADVANCE = 0.6;
const GOOSE = { x: 140, y: 970, size: 950 };

type Blob = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  turn: number;
  color: string;
  blur: number;
  blend: "hard-light" | "normal" | "lighten";
  opacity: number;
};

const BLOBS: Blob[] = [
  { x: 449.658, y: 652.599, rx: 311.126, ry: 316.462, turn: 70, color: "#B011E8", blur: 100, blend: "hard-light", opacity: 1 },
  { x: 686.793, y: 1443.34, rx: 208.812, ry: 211.997, turn: 89.52, color: "#B310FF", blur: 140, blend: "normal", opacity: 1 },
  { x: 406.049, y: 927.243, rx: 176.773, ry: 179.55, turn: 89.52, color: "#FF9900", blur: 100, blend: "lighten", opacity: 0.5 },
  { x: 565.155, y: 1157.97, rx: 379.483, ry: 380.775, turn: 70, color: "#454ACF", blur: 100, blend: "hard-light", opacity: 1 },
];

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

function GlowBlob(props: Blob) {
  return (
    <View
      style={{
        position: "absolute",
        left: props.x - props.rx,
        top: props.y - props.ry,
        width: props.rx * 2,
        height: props.ry * 2,
        borderRadius: "50%",
        backgroundColor: props.color,
        filter: `blur(${props.blur}px)`,
        mixBlendMode: props.blend,
        opacity: props.opacity,
        transform: `rotate(${props.turn}deg)`,
      }}
    />
  );
}

function SpectrumBars() {
  const frame = useCurrentFrame();
  const data = useAudioData(AUDIO, { bands: BANDS });
  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
      draw={(cx) => {
        const levels = centerLow(spreadLeak(spectrumBins(averagedLevels(data, frame()))));
        cx.fillStyle = "#ffffff";
        for (let bar = 0; bar < BINS; bar++) {
          const height = Math.min(BAR.max, Math.max(BAR.min, levels[bar] * BAR.gain));
          cx.beginPath();
          cx.roundRect(BAR.x + bar * BAR.pitch, BAR.y - height / 2, BAR.size, height, BAR.radius);
          cx.fill();
        }
      }}
    />
  );
}

function Subtitles() {
  const frame = useCurrentFrame();
  const family = loadFontFile(FONT_FILE);
  const cues = signal<Cue[] | null>(null);
  const handle = delayRender("thought.vtt");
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
        cx.font = `${SUBTITLE.size}px ${family()}`;
        cx.textAlign = "left";
        cx.textBaseline = "alphabetic";
        cx.fillStyle = "#ffffff";
        wrapLines(cue.text, SUBTITLE.width, charWidth).forEach((line, index) => {
          const x = SUBTITLE.x + Math.floor((SUBTITLE.width - line.length * charWidth) / 2);
          cx.fillText(line, x, HEIGHT * SUBTITLE.top + index * linePitch);
        });
      }}
    />
  );
}

function Goose() {
  return (
    <Img
      src={goose}
      style={{ position: "absolute", left: GOOSE.x, top: GOOSE.y, width: GOOSE.size, height: GOOSE.size, objectFit: "fill" }}
    />
  );
}

function TikTok() {
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT, overflow: "hidden" }}>
      <Audio src={AUDIO} />
      {BLOBS.map((blob) => (
        <GlowBlob key={blob.color} {...blob} />
      ))}
      <SpectrumBars />
      <Subtitles />
      <Goose />
    </View>
  );
}

mount(() => (
  <Composition
    id="tiktok"
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={FRAMES}
    background="#000000"
    component={TikTok}
  />
));
