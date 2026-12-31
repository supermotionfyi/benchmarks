import { mount, Text, View } from "nsh";
import { AbsoluteFill, Composition, useCurrentFrame } from "supermotion";
import { clamp, ease, textTop } from "./common";

const DURATION = 150;

function Title() {
  const frame = useCurrentFrame();
  const scale = () => 0.6 + 0.4 * ease(frame() / 20);
  const titleIn = () => ease((frame() - 6) / 20);
  return (
    <AbsoluteFill style={{ backgroundColor: "#0B1020" }}>
      <View
        style={{
          position: "absolute",
          left: 960 - 110,
          top: 360 - 110,
          width: 220,
          height: 220,
          borderRadius: 36,
          backgroundColor: "#7C3AED",
          transform: `rotate(${frame() * 1.2}deg) scale(${scale()})`,
        }}
      />
      <Text
        style={{
          position: "absolute",
          left: 0,
          width: 1920,
          top: textTop(660, 120),
          textAlign: "center",
          fontFamily: "Inter",
          fontWeight: 700,
          fontSize: 120,
          color: "#F8FAFC",
          opacity: clamp((frame() - 6) / 14),
          transform: `translateY(${40 * (1 - titleIn())}px)`,
        }}
      >
        Hello from code
      </Text>
      <Text
        style={{
          position: "absolute",
          left: 0,
          width: 1920,
          top: textTop(740, 40),
          textAlign: "center",
          fontFamily: "Inter",
          fontWeight: 400,
          fontSize: 40,
          color: "#94A3B8",
          opacity: clamp((frame() - 16) / 14),
        }}
      >
        1920 x 1080, 30 fps
      </Text>
      <View
        style={{
          position: "absolute",
          left: 660,
          top: 800,
          width: 600 * clamp(frame() / 149),
          height: 8,
          borderRadius: 4,
          backgroundColor: "#38BDF8",
        }}
      />
    </AbsoluteFill>
  );
}

mount(() => <Composition id="title" width={1920} height={1080} fps={30} durationInFrames={DURATION} component={Title} />);