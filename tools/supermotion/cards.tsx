import { mount, Text, View } from "nsh";
import { AbsoluteFill, Composition, useCurrentFrame } from "supermotion";
import { ease, mix, textTop } from "./common";

const DURATION = 150;
const COLUMNS = 10;

function Card({ index }: { index: number }) {
  const frame = useCurrentFrame();
  const i = index;
  const column = i % COLUMNS;
  const row = Math.floor(i / COLUMNS);
  const enter = () => ease((frame() - i / 2) / 18);
  const accent = () => mix("#38BDF8", "#F472B6", 0.5 + 0.5 * Math.sin((frame() + 9 * i) / 15));
  const fill = () => (25 + ((3 * frame() + 19 * i) % 75)) / 100;
  // NSH, like CSS, places a child of a bordered box from the padding edge, 1 px inside the
  // card, so everything the scene measures from the card's top left sits 1 px nearer.
  const inset = 15;
  return (
    <View
      style={{
        position: "absolute",
        left: 120 + column * 186.7 - 80,
        top: 110 + row * 172 - 70,
        width: 160,
        height: 140,
        borderRadius: 18,
        backgroundColor: "#0F172A",
        borderWidth: 1,
        borderColor: "#334155",
        boxShadow: "0 14px 28px rgba(0,0,0,0.5)",
        opacity: enter(),
        transform: `translateX(${6 * Math.cos((frame() + 3 * i) / 19)}px) translateY(${
          10 * Math.sin((frame() + 5 * i) / 14) + 60 * (1 - enter())
        }px) rotate(${3.5 * Math.sin((frame() + 7 * i) / 20)}deg)`,
      }}
    >
      <View
        style={{ position: "absolute", left: inset, top: inset, width: 14, height: 14, borderRadius: 7, backgroundColor: accent() }}
      />
      <Text
        style={{
          position: "absolute",
          left: inset,
          top: textTop(84 - 1, 34),
          fontFamily: "Inter",
          fontWeight: 700,
          fontSize: 34,
          color: "#F8FAFC",
        }}
      >
        {String(Math.floor(frame() * 2.4) + 17 * i)}
      </Text>
      <View
        style={{
          position: "absolute",
          left: inset,
          top: 112 - 1,
          width: 128,
          height: 6,
          borderRadius: 3,
          backgroundColor: "#1E293B",
          overflow: "hidden",
        }}
      >
        <View style={{ width: 128 * fill(), height: 6, backgroundColor: accent() }} />
      </View>
    </View>
  );
}

function Cards() {
  return (
    <AbsoluteFill style={{ backgroundImage: "linear-gradient(135deg, #040711, #1E1B4B)" }}>
      {Array.from({ length: 60 }, (_, index) => (
        <Card index={index} />
      ))}
    </AbsoluteFill>
  );
}

mount(() => <Composition id="cards" width={1920} height={1080} fps={30} durationInFrames={DURATION} component={Cards} />);