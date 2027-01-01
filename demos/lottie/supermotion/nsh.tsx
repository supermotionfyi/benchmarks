import { Canvas, Text, View, mount, type CanvasRenderingContext2D, type ViewStyle } from "nsh";
import { AbsoluteFill, Audio, Composition, Freeze, Lottie, Sequence, loadFontFile, useCurrentFrame } from "supermotion";

import { END, FPS } from "./beat";
import {
  HEIGHT,
  MONO,
  PLACEMENTS,
  PUPIL_COLOR,
  RING_COLOR,
  TIGER_CAMERA,
  WIDTH,
  bgRings,
  runWidth,
  textGroups,
  type Camera,
  type Family,
  type Group,
  type Placement,
  type RectRun,
  type TextRun,
} from "./scene";

const FRAMES_PER_BEAT = 30;
const RING_COUNT = 25;
const RING_STEP = 62;
const RING_SQUASH = 0.86;
const RING_WOBBLE = 10;
const RING_BASE_OPACITY = 0.32;
const RING_OPACITY_STEP = 0.012;
const RING_WIDTH = 2;
const MASTER_GAIN_DB = 3.5;
const ASCENT: Readonly<Record<Family, number>> = { display: 2409 / 2048, mono: 1.025, serif: 0.99 };
const LINE: Readonly<Record<Family, number>> = { display: 1.50537, mono: 1.3, serif: 1.3 };
const INK_ASCENT: Readonly<Record<Family, number>> = { display: 0.875, mono: 0.78, serif: 0.8 };
const INK_DESCENT: Readonly<Record<Family, number>> = { display: 0.05, mono: 0.28, serif: 0.08 };
const ITALIC_OVERHANG = 0.08;
const WRAP_MARGIN = 0.5;

type Families = Readonly<Record<Family, string>>;

function RunText(props: { families: Families; run: TextRun }) {
  const run = props.run;
  const family = run.font.family;
  const size = run.font.size;
  const centered = run.anchor === "middle";
  const pad = family === MONO ? 0 : size * ITALIC_OVERHANG;
  const margin = centered ? size * WRAP_MARGIN : 0;
  const boxWidth = run.clipWidth ?? runWidth(run) + 2 * pad;
  return (
    <View
      style={{
        position: "absolute",
        left: centered ? run.x - boxWidth / 2 : run.x,
        top: run.y - INK_ASCENT[family] * size,
        width: boxWidth,
        height: (INK_ASCENT[family] + INK_DESCENT[family]) * size,
        overflow: "hidden",
      }}
    >
      <Text
        style={{
          position: "absolute",
          left: centered ? -margin : 0,
          top: -(ASCENT[family] - INK_ASCENT[family]) * size,
          width: boxWidth + 2 * margin,
          textAlign: centered ? "center" : "left",
          fontFamily: props.families[family],
          fontWeight: run.font.weight,
          fontStyle: run.font.italic ? "italic" : "normal",
          fontSize: size,
          lineHeight: LINE[family] * size,
          letterSpacing: run.spacing,
          color: run.color,
        }}
      >
        {run.text}
      </Text>
    </View>
  );
}

function rectStyle(rect: RectRun): ViewStyle {
  return {
    position: "absolute",
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
    backgroundColor: rect.color,
    opacity: rect.alpha,
  };
}

function groupStyle(group: Group): ViewStyle {
  return {
    position: "absolute",
    left: 0,
    top: 0,
    width: WIDTH,
    height: HEIGHT,
    opacity: group.opacity,
    transform: `translate(${group.px}px, ${group.py + group.dy}px) scale(${group.scale}) translate(${-group.px}px, ${-group.py}px)`,
  };
}

function drawRings(cx: CanvasRenderingContext2D, frame: number): void {
  const rings = bgRings(frame);
  cx.save();
  cx.translate(WIDTH / 2, HEIGHT / 2);
  cx.rotate(rings.turn);
  cx.strokeStyle = RING_COLOR;
  cx.lineWidth = RING_WIDTH;
  for (let i = 1; i <= RING_COUNT; i++) {
    const radius = i * RING_STEP;
    const wobble = Math.sin(i * 0.9 + rings.phase) * RING_WOBBLE;
    cx.globalAlpha = Math.max(0, RING_BASE_OPACITY - i * RING_OPACITY_STEP);
    cx.beginPath();
    cx.ellipse(0, 0, radius + wobble, radius * RING_SQUASH - wobble, 0, 0, Math.PI * 2);
    cx.stroke();
  }
  cx.restore();
}

function Placed(props: { placement: Placement; frame: () => number }) {
  const placement = props.placement;
  const tile = (
    <Lottie
      src={`assets/${placement.file}`}
      loop
      style={{ left: placement.x, top: placement.top(props.frame()), width: placement.size, height: placement.size }}
    />
  );
  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: WIDTH,
        height: HEIGHT,
        opacity: placement.motion(props.frame()).opacity,
        transform: placement.motion(props.frame()).transform,
      }}
    >
      <Sequence from={placement.startFrame} durationInFrames={placement.durationInFrames} layout="none">
        {placement.frozen ? <Freeze frame={0}>{tile}</Freeze> : tile}
      </Sequence>
    </View>
  );
}

function TigerZoom(props: { frame: () => number }) {
  return (
    <>
      {() => {
        const frame = props.frame();
        if (frame < TIGER_CAMERA.startFrame || frame >= TIGER_CAMERA.startFrame + TIGER_CAMERA.durationInFrames) return null;
        const camera: Camera = TIGER_CAMERA.camera(frame);
        const cover = { position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT } as const;
        return (
          <View style={{ ...cover, overflow: "hidden", opacity: camera.opacity }}>
            {camera.flat ? (
              <View style={{ ...cover, backgroundColor: PUPIL_COLOR }} />
            ) : (
              <Sequence from={TIGER_CAMERA.startFrame} durationInFrames={TIGER_CAMERA.durationInFrames} layout="none">
                <Freeze frame={0}>
                  <Lottie
                    src={`assets/${TIGER_CAMERA.file}`}
                    loop
                    style={{ left: camera.left, top: camera.top, width: camera.size, height: camera.size }}
                  />
                </Freeze>
              </Sequence>
            )}
          </View>
        );
      }}
    </>
  );
}

function Launch() {
  const frame = useCurrentFrame();
  const display = loadFontFile("assets/Anton-Regular.ttf");
  const mono = loadFontFile("assets/IBMPlexMono-Medium.ttf");
  loadFontFile("assets/IBMPlexMono-SemiBold.ttf");
  const serif = loadFontFile("assets/InstrumentSerif-Italic.ttf");
  const families = (): Families => ({ display: display(), mono: mono(), serif: serif() });
  return (
    <AbsoluteFill style={{ backgroundColor: "#0b0b0b" }}>
      <Canvas
        style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
        draw={(cx) => drawRings(cx, frame())}
      />
      {PLACEMENTS.map((placement) => (
        <Placed placement={placement} frame={frame} />
      ))}
      <TigerZoom frame={frame} />
      {() => {
        const names = families();
        return textGroups(frame()).map((group) => (
          <View style={groupStyle(group)}>
            {group.texts.map((run) => (
              <RunText families={names} run={run} />
            ))}
            {group.rects.map((rect) => (
              <View style={rectStyle(rect)} />
            ))}
          </View>
        ));
      }}
      <Audio src="assets/soundtrack.wav" volume={Math.pow(10, MASTER_GAIN_DB / 20)} />
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition id="lottie" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={END * FRAMES_PER_BEAT} component={Launch} />
));
