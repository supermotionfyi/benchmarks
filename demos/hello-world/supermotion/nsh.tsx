import { mount, Text, View } from "nsh";
import { AbsoluteFill, Composition, interpolateColors, keyframes, loadFontFile, useCurrentFrame } from "supermotion";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const DURATION_S = 30;
const SLUG = "Renderer!";
const DM_ASCENT = 0.992;
const DM_LINE = 1.302;
const MONO_ASCENT = 1.02;
const MONO_LINE = 1.32;

const TITLE_SIZE = 150;
const READOUT_SIZE = 74;

const BACKGROUNDS = ["#ffffff", "#f8fafc", "#fff7ed", "#fef2f2", "#f7fee7", "#ecfdf5", "#faf5ff"];
const BACKGROUND_STOPS = BACKGROUNDS.map((_color, index) => index * 5 * FPS);

const SQUARE_PATH = keyframes([
  { at: 0, value: [0, 0] },
  { at: 2 * FPS, value: [200, 480] },
  { at: 6 * FPS, value: [750, -400] },
  { at: 10 * FPS, value: [1310, 480] },
]);

function readout(index: number): string {
  return `This frame index: ${index}, second: ${Math.fround(index / FPS).toFixed(2)}`;
}

function HelloWorld() {
  const frame = useCurrentFrame();
  const dmSans = loadFontFile("assets/DMSans-Medium.ttf");
  const mono = loadFontFile("assets/JetBrainsMono-Regular.ttf");
  return (
    <AbsoluteFill
      style={{
        backgroundColor: interpolateColors(frame(), BACKGROUND_STOPS, BACKGROUNDS, { extrapolateRight: "clamp" }),
      }}
    >
      <View
        style={{
          position: "absolute",
          left: 400,
          top: 400,
          width: 200,
          height: 200,
          backgroundColor: "#0000ff",
          translate: [SQUARE_PATH(frame())[0], SQUARE_PATH(frame())[1]],
        }}
      />
      <Text
        style={{
          position: "absolute",
          left: 99,
          top: 300 - TITLE_SIZE * DM_ASCENT,
          fontFamily: dmSans() || "DM Sans",
          fontWeight: 500,
          fontSize: TITLE_SIZE,
          lineHeight: TITLE_SIZE * DM_LINE,
          color: "#000000",
        }}
      >
        Hello {SLUG}
      </Text>
      <Text
        style={{
          position: "absolute",
          left: 100,
          top: 440 - READOUT_SIZE * MONO_ASCENT,
          fontFamily: mono() || "JetBrains Mono",
          fontWeight: 500,
          fontSize: READOUT_SIZE,
          lineHeight: READOUT_SIZE * MONO_LINE,
          color: "#3b5563",
        }}
      >
        {readout(frame())}
      </Text>
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition
    id="hello-world"
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={DURATION_S * FPS}
    background="#ffffff"
    component={HelloWorld}
  />
));
