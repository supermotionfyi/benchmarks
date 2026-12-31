import { mount, Text, View } from "nsh";
import { AbsoluteFill, Audio, Composition, useCurrentFrame } from "supermotion";
import { mix, textTop } from "./common";
import captions from "./assets/captions.json";
import tone from "./assets/tone.wav";

const DURATION = 1800;
const BARS = 24;

type Caption = { from: number; to: number; words: string[] };
const CAPTIONS: Caption[] = captions;

function captionAt(f: number): Caption | undefined {
  for (const caption of CAPTIONS) {
    if (caption.from <= f && f < caption.to) return caption;
  }
  return undefined;
}

function Long() {
  const frame = useCurrentFrame();
  const seconds = () => Math.floor(frame() / 30);
  const clock = () => `${String(Math.floor(seconds() / 60)).padStart(2, "0")}:${String(seconds() % 60).padStart(2, "0")}`;
  return (
    <AbsoluteFill style={{ backgroundImage: "linear-gradient(160deg, #0B1020, #312E81)" }}>
      {Array.from({ length: BARS }, (_, i) => {
        const height = () =>
          60 + 200 * (0.5 + 0.5 * Math.sin(frame() / 9 + i * 0.6)) * (0.5 + 0.5 * Math.sin(frame() / 47 + i));
        return (
          <View
            style={{
              position: "absolute",
              left: 96 + i * 73,
              top: 760 - height(),
              width: 44,
              height: height(),
              borderRadius: 8,
              backgroundColor: mix("#7C3AED", "#38BDF8", i / 23),
            }}
          />
        );
      })}
      <Text
        style={{
          position: "absolute",
          left: 0,
          width: 1920,
          top: textTop(920, 64),
          textAlign: "center",
          fontFamily: "Inter",
          fontWeight: 700,
          fontSize: 64,
          color: "#94A3B8",
        }}
      >
        {(() => {
          const caption = captionAt(frame());
          if (!caption) return null;
          const current = Math.floor(((frame() - caption.from) / (caption.to - caption.from)) * caption.words.length);
          return caption.words.map((word, k) => (
            <Text style={{ color: k === current ? "#FFD23F" : "#94A3B8" }}>
              {k < caption.words.length - 1 ? `${word} ` : word}
            </Text>
          ));
        })()}
      </Text>
      <Text
        style={{
          position: "absolute",
          left: 0,
          width: 1856,
          top: textTop(92, 36),
          textAlign: "right",
          fontFamily: "Inter",
          fontWeight: 600,
          fontSize: 36,
          color: "#F8FAFC",
        }}
      >
        {clock()}
      </Text>
      <View
        style={{
          position: "absolute",
          left: 0,
          top: 1072,
          width: (1920 * frame()) / 1799,
          height: 8,
          backgroundColor: "#FFD23F",
        }}
      />
      <Audio src={tone} />
    </AbsoluteFill>
  );
}

mount(() => <Composition id="long" width={1920} height={1080} fps={30} durationInFrames={DURATION} component={Long} />);