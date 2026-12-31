import { mount, Text, View } from "nsh";
import { AbsoluteFill, Composition, Sequence, Video, useCurrentFrame } from "supermotion";
import { ease, textTop } from "./common";
import clip from "./assets/clip.mp4";

const DURATION = 300;

// The picture in picture: 480x270 in the bottom right, 48 px from the edges. It starts at
// clip frame 60 and wraps at 300, so the first 240 frames play the clip from 2 s and the last
// 60 play it from the start.
const PIP = {
  position: "absolute",
  left: 1920 - 48 - 480,
  top: 1080 - 48 - 270,
  width: 480,
  height: 270,
  borderRadius: 20,
  boxShadow: "0 12px 32px rgba(0,0,0,0.5)",
} as const;

function Footage() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Video src={clip} muted style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080 }} />
      <Sequence from={0} durationInFrames={240}>
        <Video src={clip} muted trimStart={2} style={PIP} />
      </Sequence>
      <Sequence from={240}>
        <Video src={clip} muted style={PIP} />
      </Sequence>
      <View
        style={{
          position: "absolute",
          left: 1920 - 48 - 480,
          top: 1080 - 48 - 270,
          width: 480,
          height: 270,
          borderWidth: 4,
          borderColor: "#FFFFFF",
          borderRadius: 20,
        }}
      />
      <View
        style={{
          position: "absolute",
          left: -800 + 864 * ease((frame() - 15) / 24),
          top: 886,
          width: 760,
          height: 130,
          borderRadius: 16,
          backgroundColor: "rgba(11,16,32,0.85)",
        }}
      >
        <Text
          style={{
            position: "absolute",
            left: 32,
            top: textTop(60, 48),
            fontFamily: "Inter",
            fontWeight: 700,
            fontSize: 48,
            color: "#F8FAFC",
          }}
        >
          Picture in picture
        </Text>
        <Text
          style={{
            position: "absolute",
            left: 32,
            top: textTop(104, 30),
            fontFamily: "Inter",
            fontWeight: 400,
            fontSize: 30,
            color: "#94A3B8",
          }}
        >
          {`frame ${String(frame()).padStart(3, "0")}`}
        </Text>
      </View>
    </AbsoluteFill>
  );
}

mount(() => <Composition id="footage" width={1920} height={1080} fps={30} durationInFrames={DURATION} component={Footage} />);