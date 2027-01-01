import { Canvas, mount, View, type CanvasRenderingContext2D } from "nsh";
import { Audio, Composition, Img, useAudioData, useCurrentFrame } from "supermotion";
import duck from "./assets/duck.jpg";
import goose from "./assets/goose.jpeg";
import guest from "./assets/guest.jpg";
import { paintScene, YELLOW } from "./art";
import { BANDS, BINS, averagedLevels, spectrumBins, spreadLeak } from "./spectrum";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 60;
const FRAMES = 3600;
const AUDIO = "assets/final.mp3";

const INK = "#000000";
const AVATAR = { radius: 180, ring: 16, cy: 680 };
const BAR = { width: 16, pitch: 20, radius: 4, y: 950, min: 10, max: 40, gain: 200 };
const PILL = { x: 776, y: 900, width: 368, height: 100, radius: 32 };

const SPEAKERS = [
  { image: goose, cx: 400, barsX: 240, color: INK },
  { image: guest, cx: 960, barsX: 800, color: YELLOW },
  { image: duck, cx: 1520, barsX: 1360, color: INK },
] as const;

function SceneArt() {
  return <Canvas style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }} draw={(cx) => paintScene(cx)} />;
}

function Speaker(props: { image: string; cx: number }) {
  const size = (AVATAR.radius + AVATAR.ring) * 2;
  const box = { position: "absolute" as const, left: props.cx - size / 2, top: AVATAR.cy - size / 2, width: size, height: size };
  const radius = { borderRadius: size / 2 };
  const photo = AVATAR.radius * 2;
  return (
    <>
      <View style={{ ...box, ...radius, overflow: "hidden" }}>
        <Img
          src={props.image}
          style={{ position: "absolute", left: AVATAR.ring, top: AVATAR.ring, width: photo, height: photo }}
        />
      </View>
      <View style={{ ...box, ...radius, borderWidth: AVATAR.ring, borderColor: INK }} />
    </>
  );
}

function paintBars(cx: CanvasRenderingContext2D, levels: number[], x: number, color: string): void {
  cx.fillStyle = color;
  for (let bar = 0; bar < BINS; bar++) {
    const height = Math.min(BAR.max, Math.max(BAR.min, levels[bar] * BAR.gain));
    cx.beginPath();
    cx.roundRect(x + bar * BAR.pitch, BAR.y - height / 2, BAR.width, height, BAR.radius);
    cx.fill();
  }
}

function paintPill(cx: CanvasRenderingContext2D): void {
  cx.fillStyle = INK;
  cx.beginPath();
  cx.roundRect(PILL.x, PILL.y, PILL.width, PILL.height, PILL.radius);
  cx.fill();
}

function VoiceLevels() {
  const frame = useCurrentFrame();
  const data = useAudioData(AUDIO, { bands: BANDS });
  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
      draw={(cx) => {
        const levels = spreadLeak(spectrumBins(averagedLevels(data, frame())));
        paintBars(cx, levels, SPEAKERS[0].barsX, SPEAKERS[0].color);
        paintPill(cx);
        paintBars(cx, levels, SPEAKERS[1].barsX, SPEAKERS[1].color);
        paintBars(cx, levels, SPEAKERS[2].barsX, SPEAKERS[2].color);
      }}
    />
  );
}

function Podcast() {
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}>
      <Audio src={AUDIO} />
      <SceneArt />
      {SPEAKERS.map((speaker) => (
        <Speaker key={speaker.cx} image={speaker.image} cx={speaker.cx} />
      ))}
      <VoiceLevels />
    </View>
  );
}

mount(() => (
  <Composition id="podcast" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={FRAMES} component={Podcast} />
));
