import { mount, signal, Text, View, type ViewStyle } from "nsh";
import {
  AbsoluteFill,
  Composition,
  Easing,
  RuntimeShader,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  loadFontFile,
  spring,
  useCurrentFrame,
} from "supermotion";
import triangleUrl from "./assets/triangle.sksl?url";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 60;
const DURATION_S = 6;

const TAU = Math.fround(2 * Math.PI);
const RADIANS_TO_DEGREES = Math.fround(57.2957795130823208767981548141051703);
const YAW_PERIOD_S = 4;
const ROLL_PERIOD_S = 12;
const READOUT_PAD = 3;

const SHADER_LEFT = 820;
const SHADER_WIDTH = 1100;
const NEON = "#ff2bd6";
const WIDE_GLOW_BLUR = 36;
const TIGHT_GLOW_BLUR = 10;
const GLOW_PASSES = [TIGHT_GLOW_BLUR, WIDE_GLOW_BLUR, TIGHT_GLOW_BLUR, WIDE_GLOW_BLUR];

const DM_ASCENT = 0.992;
const DM_LINE = 1.302;
const MONO_ASCENT = 1.02;
const MONO_LINE = 1.32;

const TITLE = { text: "NEON", x: 140, y: 480, size: 190, tracking: 6 };
const SUBTITLE_TITLE = { text: "TRIANGLE", x: 146, y: 620, size: 104, tracking: 14 };
type TitleLine = typeof TITLE;

const SUBTITLE = { text: "one SkSL shader, drawn by Skia on the GPU", x: 148, y: 720, size: 30, color: "#f5d0fe" };
const READOUT = { x: 148, y: 1000, size: 24, color: "#a78bfa" };
type MonoLine = typeof READOUT;

const FRAME: ViewStyle = { position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT };

const TITLE_FLICKER_S = [0.2, 0.24, 0.3, 0.33, 0.4, 0.43, 0.56, 0.58, 0.66, 0.8];
const TITLE_FLICKER = [0, 1, 1, 0.15, 0.15, 1, 1, 0.4, 0.4, 1];
const SUBTITLE_FADE_S = [0.9, 1.5];
const SUBTITLE_SLIDE_X = -40;
const SUBTITLE_SLIDE = { mass: 1, stiffness: 140, damping: 20 };

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const f32 = Math.fround;

function f32Angle(seconds: number, period: number): number {
  return f32(f32(f32(seconds) * TAU) / f32(period));
}

function rustRound(value: number): number {
  const below = Math.floor(value);
  const fraction = value - below;
  if (fraction < 0.5) return below;
  if (fraction > 0.5) return below + 1;
  return below % 2 === 0 ? below : below + 1;
}

function degrees(angle: number): string {
  const wrapped = f32(f32(angle * RADIANS_TO_DEGREES) % 360);
  return String(rustRound(wrapped)).padStart(READOUT_PAD, "0");
}

function readout(index: number): string {
  const seconds = f32(f32(index) / f32(FPS));
  const yaw = degrees(f32Angle(seconds, YAW_PERIOD_S));
  const roll = degrees(f32Angle(seconds, ROLL_PERIOD_S));
  const frame = String(index).padStart(READOUT_PAD, "0");
  return `yaw ${yaw}\u00b0  roll ${roll}\u00b0  frame ${frame}`;
}

function loadText(url: string): () => string {
  const text = signal("");
  const handle = delayRender(url);
  fetch(url)
    .then((response) => response.text())
    .then(
      (source) => {
        text.set(source);
        continueRender(handle);
      },
      (reason: unknown) => cancelRender(`loading ${url}: ${String(reason)}`),
    );
  return text;
}

function NeonTitle(props: { opacity: () => number; family: () => string }) {
  const line = (spec: TitleLine, color: string, blur: number | null) => (
    <Text
      style={{
        position: "absolute",
        left: spec.x - spec.tracking * 0.5,
        top: spec.y - spec.size * DM_ASCENT,
        fontFamily: props.family() || "DM Sans",
        fontWeight: 500,
        fontSize: spec.size,
        lineHeight: spec.size * DM_LINE,
        letterSpacing: spec.tracking,
        color,
        textShadow: blur === null ? "none" : `0 0 ${blur}px ${NEON}`,
      }}
    >
      {spec.text}
    </Text>
  );
  return (
    <View style={{ ...FRAME, opacity: props.opacity() }}>
      {GLOW_PASSES.map((blur, pass) => (
        <View key={pass} style={FRAME}>
          {line(TITLE, "transparent", blur)}
          {line(SUBTITLE_TITLE, "transparent", blur)}
        </View>
      ))}
      {line(TITLE, "#ffffff", null)}
      {line(SUBTITLE_TITLE, "#ffffff", null)}
    </View>
  );
}

function NeonTriangle() {
  const frame = useCurrentFrame();
  const dmSans = loadFontFile("assets/DMSans-Medium.ttf");
  const mono = loadFontFile("assets/JetBrainsMono-Regular.ttf");
  const sksl = loadText(triangleUrl);
  const seconds = () => f32(f32(frame()) / f32(FPS));
  const titleOpacity = () => interpolate(seconds(), TITLE_FLICKER_S, TITLE_FLICKER, CLAMP);
  const subtitleOpacity = () =>
    interpolate(seconds(), SUBTITLE_FADE_S, [0, 1], { ...CLAMP, easing: Easing.bezier(0, 0, 0.58, 1) });
  const subtitleSlide = () =>
    SUBTITLE_SLIDE_X * (1 - spring({ frame: frame() - SUBTITLE_FADE_S[0] * FPS, fps: FPS, config: SUBTITLE_SLIDE }));
  const monoStyle = (line: MonoLine): ViewStyle => ({
    position: "absolute",
    left: line.x,
    top: line.y - line.size * MONO_ASCENT,
    fontFamily: mono() || "JetBrains Mono",
    fontWeight: 400,
    fontSize: line.size,
    lineHeight: line.size * MONO_LINE,
    color: line.color,
  });
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {() =>
        sksl() ? (
          <RuntimeShader
            source={() => sksl()}
            width={SHADER_WIDTH}
            height={HEIGHT}
            uniforms={() => ({
              iResolution: [SHADER_WIDTH, HEIGHT, 1],
              uYaw: f32Angle(seconds(), YAW_PERIOD_S),
              uRoll: f32Angle(seconds(), ROLL_PERIOD_S),
              uColor: NEON,
            })}
            style={{ position: "absolute", left: SHADER_LEFT, top: 0 }}
          />
        ) : null
      }
      <NeonTitle opacity={titleOpacity} family={dmSans} />
      <View style={{ ...FRAME, opacity: subtitleOpacity(), translate: [subtitleSlide(), 0] }}>
        <Text style={monoStyle(SUBTITLE)}>{SUBTITLE.text}</Text>
      </View>
      <View style={{ ...FRAME, opacity: subtitleOpacity() }}>
        <Text style={monoStyle(READOUT)}>{readout(frame())}</Text>
      </View>
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition
    id="neon-triangle"
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={DURATION_S * FPS}
    background="#000000"
    component={NeonTriangle}
  />
));
