import { mount } from "nsh";
import { AbsoluteFill, Audio, Composition, Svg, useCurrentFrame } from "supermotion";

import { frameTime, pondFrame } from "./pond";

const WIDTH = 1080;
const HEIGHT = 1350;
const FPS = 48;
const DURATION_S = 12;
const GAIN_DB = -4.5;
const EDGE_FADE_S = 0.008;

function Ripple() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <Svg
        src={() => pondFrame(frameTime(frame()))}
        width={WIDTH}
        height={HEIGHT}
        style={{ position: "absolute", left: 0, top: 0 }}
      />
      <Audio
        src="assets/ripples.flac"
        volume={Math.pow(10, GAIN_DB / 20)}
        fadeIn={(EDGE_FADE_S * FPS)}
        fadeOut={(EDGE_FADE_S * FPS)}
      />
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition id="ripple" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={DURATION_S * FPS} component={Ripple} />
));
