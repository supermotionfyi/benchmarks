import { mount, Text, View, type TextStyle } from "nsh";
import {
  AbsoluteFill,
  Audio,
  Composition,
  Easing,
  interpolate,
  loadFontFile,
  Path,
  Sequence,
  spring,
  useCurrentFrame,
} from "supermotion";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const SCENE_FRAMES = 180;
const TOTAL_FRAMES = SCENE_FRAMES * 4;

const PAPER = "#eeeae2";
const INK = "#152c2b";
const MUTED = "#53645e";
const LIME = "#d2f87a";
const OLIVE = "#709542";
const GRAY = "#b4bdb1";
const ROW_BG = "#29403d";

const ASCENT_RATIO = 0.992;
const LINE_HEIGHT_RATIO = 1.302;
const AUDIO_GAIN = Math.pow(10, 6.5 / 20);
const EASE_CURVE = Easing.bezier(0.16, 1.0, 0.3, 1.0);
const SPRING_CONFIG = { mass: 1, stiffness: 180, damping: 20 };

const PRODUCT_ROWS: readonly (readonly [string, string])[] = [
  ["Build", "Ready"],
  ["Review", "Ready"],
  ["Publish", "Ready"],
];

const DATA_BARS: readonly (readonly [string, number])[] = [
  ["01", 24],
  ["02", 41],
  ["03", 58],
  ["04", 76],
];

const SYSTEM_CARDS: readonly (readonly [string, string, string])[] = [
  ["01", "Describe", "Rust + SVG"],
  ["02", "Inspect", "Frames + sound"],
  ["03", "Render", "Video file"],
];

function ramp(localFrame: number, startSec: number): number {
  return interpolate(localFrame / FPS, [startSec, startSec + 0.8], [0, 1], {
    easing: EASE_CURVE,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

function rise(localFrame: number, startSec: number): number {
  return spring({
    frame: localFrame,
    fps: FPS,
    delay: startSec * FPS,
    from: 56,
    to: 0,
    config: SPRING_CONFIG,
  });
}

function baselineTop(y: number, fontSize: number, lineHeight?: number): number {
  const height = lineHeight ?? fontSize * LINE_HEIGHT_RATIO;
  return y - height * (ASCENT_RATIO / LINE_HEIGHT_RATIO);
}

function fontStyle(
  family: () => string,
  fontSize: number,
  color: string,
  extra?: TextStyle,
): TextStyle {
  return {
    fontFamily: family(),
    fontWeight: 500,
    fontSize,
    color,
    ...extra,
  };
}

function SceneHeader(props: { family: () => string; number: string; title: string }) {
  return (
    <>
      <View
        style={{
          position: "absolute",
          left: 192,
          top: 130,
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: OLIVE,
        }}
      />
      <Text
        style={fontStyle(props.family, 30, INK, {
          position: "absolute",
          left: 252,
          top: baselineTop(158, 30),
        })}
      >
        {props.title}
      </Text>
      <View
        style={{
          position: "absolute",
          left: 192,
          width: 1536,
          top: baselineTop(158, 30),
          alignItems: "flex-end",
        }}
      >
        <Text style={fontStyle(props.family, 30, INK)}>{props.number}</Text>
      </View>
    </>
  );
}

function SceneHeading(props: { family: () => string; text: string }) {
  return (
    <Text
      style={fontStyle(props.family, 108, INK, {
        position: "absolute",
        left: 194,
        top: baselineTop(314, 108),
        letterSpacing: -4,
      })}
    >
      {props.text}
    </Text>
  );
}

function ProductScene(props: { family: () => string }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <SceneHeader family={props.family} number="01 / 04" title="PRODUCT ANNOUNCEMENT" />
      <Text
        style={fontStyle(props.family, 208, INK, {
          position: "absolute",
          left: 188,
          top: baselineTop(445, 208, 188),
          lineHeight: 188,
          letterSpacing: -10,
        })}
      >
        Signal.
      </Text>
      <Text
        style={fontStyle(props.family, 52, INK, {
          position: "absolute",
          left: 192,
          top: baselineTop(543, 52),
        })}
      >
        Your next release,
      </Text>
      <Text
        style={fontStyle(props.family, 52, INK, {
          position: "absolute",
          left: 192,
          top: baselineTop(610, 52),
        })}
      >
        in motion.
      </Text>
      <View
        style={{
          position: "absolute",
          left: 192,
          top: 703,
          width: 380,
          height: 76,
          borderRadius: 38,
          backgroundColor: INK,
          opacity: ramp(frame(), 0.4),
        }}
      >
        <View
          style={{
            position: "absolute",
            left: 0,
            width: 380,
            top: baselineTop(50, 32),
            alignItems: "center",
          }}
        >
          <Text style={fontStyle(props.family, 32, LIME)}>A FICTIONAL PRODUCT</Text>
        </View>
      </View>
      <View
        style={{
          position: "absolute",
          left: 1000,
          top: 262,
          width: 728,
          height: 576,
          transform: `translateY(${rise(frame(), 0)}px)`,
        }}
      >
        <View
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 728,
            height: 576,
            borderRadius: 32,
            backgroundColor: INK,
          }}
        />
        <View
          style={{
            position: "absolute",
            left: 81,
            top: 76,
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: LIME,
          }}
        />
        <Text
          style={fontStyle(props.family, 38, PAPER, {
            position: "absolute",
            left: 138,
            top: baselineTop(103, 38),
          })}
        >
          Release / 01
        </Text>
        {PRODUCT_ROWS.map(([name, status], index) => {
          const start = 0.7 + index * 0.12;
          const rowTop = 162 + index * 105;
          return (
            <View
              style={{
                position: "absolute",
                left: 88,
                top: rowTop,
                width: 540,
                height: 82,
                borderRadius: 14,
                backgroundColor: ROW_BG,
                opacity: ramp(frame(), start),
                transform: `translateY(${rise(frame(), start)}px)`,
              }}
            >
              <Text
                style={fontStyle(props.family, 38, PAPER, {
                  position: "absolute",
                  left: 36,
                  top: baselineTop(54, 38),
                })}
              >
                {name}
              </Text>
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  width: 498,
                  top: baselineTop(54, 30),
                  alignItems: "flex-end",
                }}
              >
                <Text style={fontStyle(props.family, 30, LIME)}>{status}</Text>
              </View>
            </View>
          );
        })}
        <View
          style={{
            position: "absolute",
            left: 577,
            top: -57,
            width: 146,
            height: 146,
            borderRadius: 73,
            backgroundColor: LIME,
            transform: `rotate(${(frame() / FPS) * 8}deg)`,
          }}
        >
          <Path
            d="M39 73 H107 M73 39 V107 M49 49 L97 97 M49 97 L97 49"
            stroke={INK}
            strokeWidth={7}
            cap="butt"
          />
        </View>
      </View>
    </AbsoluteFill>
  );
}

function DataScene(props: { family: () => string }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <SceneHeader family={props.family} number="02 / 04" title="DATA STORY" />
      <SceneHeading family={props.family} text="Give numbers a rhythm." />
      <Text
        style={fontStyle(props.family, 248, INK, {
          position: "absolute",
          left: 186,
          top: baselineTop(646, 248, 170),
          lineHeight: 170,
          letterSpacing: -12,
        })}
      >
        {(76 * ramp(frame(), 0.55)).toFixed(0)}
      </Text>
      <Text
        style={fontStyle(props.family, 46, INK, {
          position: "absolute",
          left: 192,
          top: baselineTop(734, 46),
        })}
      >
        Weekly activations
      </Text>
      <Text
        style={fontStyle(props.family, 30, MUTED, {
          position: "absolute",
          left: 192,
          top: baselineTop(802, 30),
        })}
      >
        ILLUSTRATIVE DATA / WEEKS 01–04
      </Text>
      {DATA_BARS.map(([name, value], index) => {
        const start = 0.25 + index * 0.1;
        const x = 982 + index * 188;
        const fill = index === 3 ? OLIVE : GRAY;
        const barHeight = () => Math.max(0.5, value * 4.3 * ramp(frame(), start));
        return (
          <>
            <View
              style={{
                position: "absolute",
                left: x,
                top: 798 - barHeight(),
                width: 126,
                height: barHeight(),
                borderRadius: 8,
                backgroundColor: fill,
              }}
            />
            <View
              style={{
                position: "absolute",
                left: x,
                width: 126,
                top: baselineTop(775 - barHeight(), 36),
                alignItems: "center",
              }}
            >
              <Text style={fontStyle(props.family, 36, INK)}>
                {(value * ramp(frame(), start)).toFixed(0)}
              </Text>
            </View>
            <View
              style={{
                position: "absolute",
                left: x,
                width: 126,
                top: baselineTop(851, 30),
                alignItems: "center",
              }}
            >
              <Text style={fontStyle(props.family, 30, MUTED)}>{name}</Text>
            </View>
          </>
        );
      })}
    </AbsoluteFill>
  );
}

function SystemScene(props: { family: () => string }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <SceneHeader family={props.family} number="03 / 04" title="TECHNICAL EXPLAINER" />
      <SceneHeading family={props.family} text="Make the process visible." />
      <AbsoluteFill style={{ opacity: ramp(frame(), 0.4) }}>
        <Path
          d="M632 591 H740 M1180 591 H1288"
          stroke={OLIVE}
          strokeWidth={5}
          cap="butt"
          join="miter"
        />
        <Path
          d="M718 577 L740 591 L718 605 M1266 577 L1288 591 L1266 605"
          stroke={OLIVE}
          strokeWidth={5}
          cap="butt"
          join="miter"
        />
      </AbsoluteFill>
      {SYSTEM_CARDS.map(([num, title, subtitle], index) => {
        const start = 0.12 + index * 0.1;
        const x = 192 + index * 548;
        return (
          <View
            style={{
              position: "absolute",
              left: x,
              top: 440,
              width: 440,
              height: 302,
              borderRadius: 24,
              backgroundColor: INK,
              opacity: ramp(frame(), start),
              transform: `translateY(${rise(frame(), start)}px)`,
            }}
          >
            <Text
              style={fontStyle(props.family, 30, LIME, {
                position: "absolute",
                left: 36,
                top: baselineTop(65, 30),
              })}
            >
              {num}
            </Text>
            <Text
              style={fontStyle(props.family, 64, PAPER, {
                position: "absolute",
                left: 36,
                top: baselineTop(172, 64),
              })}
            >
              {title}
            </Text>
            <Text
              style={fontStyle(props.family, 32, GRAY, {
                position: "absolute",
                left: 36,
                top: baselineTop(244, 32),
              })}
            >
              {subtitle}
            </Text>
          </View>
        );
      })}
      <AbsoluteFill style={{ opacity: ramp(frame(), 0.65) }}>
        <Path
          d="M412 780 V824 H1508 V780"
          stroke={GRAY}
          strokeWidth={3}
          cap="butt"
          join="miter"
        />
        <View
          style={{
            position: "absolute",
            left:
              1508 -
              1096 * Math.min(1, Math.max(0, (frame() / FPS - 1.2) / 2.8)) -
              12,
            top: 812,
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: OLIVE,
          }}
        />
        <View
          style={{
            position: "absolute",
            left: 192,
            width: 1536,
            top: baselineTop(894, 30),
            alignItems: "center",
          }}
        >
          <Text style={fontStyle(props.family, 30, MUTED)}>REVISE AND REPEAT</Text>
        </View>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

function FinalScene(props: { family: () => string }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <SceneHeader family={props.family} number="04 / 04" title="CREATED WITH FFRAMES" />
      <AbsoluteFill style={{ transform: `translateY(${rise(frame(), 0.2)}px)` }}>
        <Text
          style={fontStyle(props.family, 146, INK, {
            position: "absolute",
            left: 186,
            top: baselineTop(457, 146),
            letterSpacing: -6,
          })}
        >
          Built from code.
        </Text>
        <Text
          style={fontStyle(props.family, 146, INK, {
            position: "absolute",
            left: 186,
            top: baselineTop(631, 146),
            letterSpacing: -6,
          })}
        >
          Ready to revise.
        </Text>
      </AbsoluteFill>
      <View
        style={{
          position: "absolute",
          left: 192,
          top: 750,
          width: 1536,
          height: 90,
          borderRadius: 16,
          backgroundColor: INK,
          opacity: ramp(frame(), 0.2),
        }}
      >
        <Text
          style={fontStyle(props.family, 34, PAPER, {
            position: "absolute",
            left: 48,
            top: baselineTop(59, 34),
          })}
        >
          PRODUCT DEMOS
        </Text>
        <View
          style={{
            position: "absolute",
            left: 465,
            top: 40,
            width: 14,
            height: 14,
            borderRadius: 7,
            backgroundColor: LIME,
          }}
        />
        <Text
          style={fontStyle(props.family, 34, PAPER, {
            position: "absolute",
            left: 524,
            top: baselineTop(59, 34),
          })}
        >
          DATA STORIES
        </Text>
        <View
          style={{
            position: "absolute",
            left: 901,
            top: 40,
            width: 14,
            height: 14,
            borderRadius: 7,
            backgroundColor: LIME,
          }}
        />
        <Text
          style={fontStyle(props.family, 34, PAPER, {
            position: "absolute",
            left: 960,
            top: baselineTop(59, 34),
          })}
        >
          VISUAL EXPLAINERS
        </Text>
      </View>
    </AbsoluteFill>
  );
}

function SignalLab() {
  const frame = useCurrentFrame();
  const family = loadFontFile("assets/DMSans-Medium.ttf");
  return (
    <AbsoluteFill style={{ backgroundColor: PAPER }}>
      <Audio
        src="assets/pulse.wav"
        volume={AUDIO_GAIN}
        fadeIn={0.08 * FPS}
        fadeOut={0.6 * FPS}
      />
      <Sequence from={0} durationInFrames={SCENE_FRAMES} name="Product">
        <ProductScene family={family} />
      </Sequence>
      <Sequence from={SCENE_FRAMES} durationInFrames={SCENE_FRAMES} name="Data">
        <DataScene family={family} />
      </Sequence>
      <Sequence from={SCENE_FRAMES * 2} durationInFrames={SCENE_FRAMES} name="System">
        <SystemScene family={family} />
      </Sequence>
      <Sequence from={SCENE_FRAMES * 3} durationInFrames={SCENE_FRAMES} name="Final">
        <FinalScene family={family} />
      </Sequence>
      <View
        style={{
          position: "absolute",
          left: 192,
          top: 945,
          width: 1536,
          height: 2,
          backgroundColor: GRAY,
        }}
      />
      <View
        style={{
          position: "absolute",
          left: 192,
          top: 945,
          width: Math.max(0.5, ((frame() / FPS) / 24) * 1536),
          height: 3,
          backgroundColor: OLIVE,
        }}
      />
      <Text
        style={fontStyle(family, 28, MUTED, {
          position: "absolute",
          left: 192,
          top: baselineTop(1002, 28),
        })}
      >
        FFRAMES / MOTION STUDIES
      </Text>
      <View
        style={{
          position: "absolute",
          left: 192,
          width: 1536,
          top: baselineTop(1002, 28),
          alignItems: "flex-end",
        }}
      >
        <Text style={fontStyle(family, 28, MUTED)}>24 SECONDS / SVG + RUST</Text>
      </View>
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition
    id="signal-lab"
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={TOTAL_FRAMES}
    background={PAPER}
    component={SignalLab}
  />
));
