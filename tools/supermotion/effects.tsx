import { mount, Text, View } from "nsh";
import { AbsoluteFill, Composition, useCurrentFrame } from "supermotion";
import { hexToRgb, rgbToHex, textTop } from "./common";

const DURATION = 150;
const COLOURS = ["#7C3AED", "#38BDF8", "#F472B6", "#FFD23F", "#22C55E", "#F97316", "#6366F1", "#14B8A6"];

// The gradient behind "Effects": one 2200 px period from x 0, white, lavender, blue, white at
// 0, 33, 66 and 100 percent of it, repeated, and moved left by the shift. A gradient on the
// text box runs 0 to 1920, so each frame names the stops that fall in that range, in pixels.
const PERIOD = 2200;
const STOPS = ["#FFFFFF", "#A78BFA", "#38BDF8", "#FFFFFF"].map((colour, k) => ({ colour, at: PERIOD * [0, 0.33, 0.66, 1][k] }));

function colourAt(x: number): string {
  const at = ((x % PERIOD) + PERIOD) % PERIOD;
  for (let k = 1; k < STOPS.length; k++) {
    if (at <= STOPS[k].at) {
      const a = hexToRgb(STOPS[k - 1].colour);
      const b = hexToRgb(STOPS[k].colour);
      const t = (at - STOPS[k - 1].at) / (STOPS[k].at - STOPS[k - 1].at);
      return rgbToHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return STOPS[STOPS.length - 1].colour;
}

function textGradient(shift: number): string {
  const stops: string[] = [`${colourAt(0)} 0px`];
  for (let copy = -1; copy * PERIOD - shift < 1920; copy++) {
    for (const stop of STOPS) {
      const x = copy * PERIOD - shift + stop.at;
      if (x > 0 && x < 1920) stops.push(`${stop.colour} ${x.toFixed(2)}px`);
    }
  }
  stops.push(`${colourAt(1920)} 1920px`);
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

function Effects() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: "#05060A" }}>
      {COLOURS.map((colour, i) => (
        <View
          style={{
            position: "absolute",
            left: 960 + 620 * Math.cos(frame() / 40 + i * 0.785) - 260,
            top: 540 + 300 * Math.sin(frame() / 31 + i * 0.785) - 260,
            width: 520,
            height: 520,
            borderRadius: 260,
            backgroundColor: colour,
            opacity: 0.7,
            filter: "blur(60px)",
            mixBlendMode: "screen",
          }}
        />
      ))}
      <View
        style={{
          position: "absolute",
          left: 960 - 550,
          top: 540 - 230,
          width: 1100,
          height: 460,
          borderRadius: 40,
          backdropFilter: "blur(24px)",
          backgroundColor: "rgba(255,255,255,0.1)",
          borderWidth: 2,
          borderColor: "rgba(255,255,255,0.25)",
        }}
      />
      <Text
        style={{
          position: "absolute",
          left: 0,
          width: 1920,
          top: textTop(620, 220),
          textAlign: "center",
          fontFamily: "Inter",
          fontWeight: 700,
          fontSize: 220,
          color: "transparent",
          backgroundClip: "text",
          backgroundImage: textGradient((frame() * 8) % PERIOD),
        }}
      >
        Effects
      </Text>
    </AbsoluteFill>
  );
}

mount(() => <Composition id="effects" width={1920} height={1080} fps={30} durationInFrames={DURATION} component={Effects} />);