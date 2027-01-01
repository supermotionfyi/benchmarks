import { mount, Text, View } from "nsh";
import { AbsoluteFill, Composition, RuntimeShader, Svg, loadFontFile, useCurrentFrame } from "supermotion";

import { easeInOut, easeOut, tween, tweenSpring } from "./anim";
import { AURORA_SKSL, TORUS_SKSL } from "./shaders";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const DURATION_S = 8;
const CARD_LEFT = 1040;
const CARD_TOP = 160;
const CARD_SIZE = 760;
const CARD_RADIUS = 40;
const CARD_SPRING = { mass: 1, stiffness: 180, damping: 20 };
const DM_ASCENT = 0.992;
const DM_LINE = 1.302;
const TITLE_SIZE = 128;
const SUBTITLE_SIZE = 40;
const TINT_FROM = [0x22, 0xd3, 0xee];
const TINT_TO = [0xa8, 0x55, 0xf7];
const PINK = [0xf4, 0x72, 0xb6];
const BORDER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="762" height="762" viewBox="0 0 762 762">' +
  '<rect x="1" y="1" width="760" height="760" rx="40" fill="none" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2"/></svg>';

function unit(value: number): number {
  return value / 255;
}

function tintChannel(from: number, to: number, progress: number): number {
  return unit(Math.trunc(from + (to - from) * progress));
}

function Shaders() {
  const frame = useCurrentFrame();
  const dmSans = loadFontFile("assets/DMSans-Medium.ttf");
  const seconds = () => frame() / FPS;
  const tintProgress = () => tween(seconds(), 0, DURATION_S, 0, 1, easeInOut);
  const uColorA = () => {
    const p = tintProgress();
    return [tintChannel(TINT_FROM[0], TINT_TO[0], p), tintChannel(TINT_FROM[1], TINT_TO[1], p), tintChannel(TINT_FROM[2], TINT_TO[2], p), 1];
  };
  const cardSlide = () => tweenSpring(seconds(), 0.3, 140, 0, CARD_SPRING);
  const cardOpacity = () => tween(seconds(), 0.3, 0.6, 0, 1, easeOut);
  const titleOpacity = () => tween(seconds(), 0.6, 0.8, 0, 1, easeOut);
  const titleFont = () => ({ fontFamily: dmSans() || "DM Sans", fontWeight: 500 });
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <RuntimeShader
        source={AURORA_SKSL}
        width={WIDTH}
        height={HEIGHT}
        uniforms={() => ({
          iResolution: [WIDTH, HEIGHT, 1],
          iTime: seconds(),
          uColorA: uColorA(),
          uColorB: [unit(PINK[0]), unit(PINK[1]), unit(PINK[2]), 1],
          uSpeed: 0.6,
        })}
        style={{ position: "absolute", left: 0, top: 0 }}
      />
      <View
        style={{
          position: "absolute",
          left: CARD_LEFT,
          top: CARD_TOP,
          width: CARD_SIZE,
          height: CARD_SIZE,
          opacity: cardOpacity(),
          translate: [0, cardSlide()],
        }}
      >
        <View
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: CARD_SIZE,
            height: CARD_SIZE,
            borderRadius: CARD_RADIUS,
            overflow: "hidden",
          }}
        >
          <RuntimeShader
            source={TORUS_SKSL}
            width={CARD_SIZE}
            height={CARD_SIZE}
            uniforms={() => ({ iResolution: [CARD_SIZE, CARD_SIZE, 1], iTime: seconds() })}
          />
        </View>
        <Svg src={BORDER_SVG} width={762} height={762} style={{ position: "absolute", left: -1, top: -1 }} />
      </View>
      <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT, opacity: titleOpacity() }}>
        <Text
          style={{
            position: "absolute",
            left: 120,
            top: 500 - TITLE_SIZE * DM_ASCENT,
            fontSize: TITLE_SIZE,
            lineHeight: TITLE_SIZE * DM_LINE,
            color: "#ffffff",
            ...titleFont(),
          }}
        >
          GPU shaders
        </Text>
        <Text
          style={{
            position: "absolute",
            left: 126,
            top: 580 - SUBTITLE_SIZE * DM_ASCENT,
            fontSize: SUBTITLE_SIZE,
            lineHeight: SUBTITLE_SIZE * DM_LINE,
            color: "rgba(245, 243, 255, 0.8)",
            ...titleFont(),
          }}
        >
          SkSL and Shadertoy, drawn by Skia
        </Text>
      </View>
    </AbsoluteFill>
  );
}

mount(() => <Composition id="shaders" width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={DURATION_S * FPS} component={Shaders} />);
