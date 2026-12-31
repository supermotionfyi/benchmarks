import { Text, View } from "nsh";
import { AbsoluteFill, type Camera3D, pixelSize, projectToScreen } from "supermotion";
import { mat4TransformPoint, smoothstep, v3Dist } from "./math3d";
import {
  HEIGHT,
  STORY,
  WIDTH,
  WORD,
  aabbCenter,
  isDroppedLostAt,
  letterWorldAt,
  placedCountAt,
} from "./story";

const INK = "#1c1d20";
const ORANGE = "#ff4a00";

function TrackingBracket(props: { t: () => number; camera: () => Camera3D; monoFamily: () => string }) {
  const data = () => {
    const t = props.t();
    const shown = smoothstep(STORY.beats.drop + 0.3, STORY.beats.drop + 0.5, t);
    if (shown <= 0.001 || !isDroppedLostAt(t)) return null;
    const letter = STORY.letters[STORY.dropped];
    const world = letterWorldAt(letter, t, STORY.keys, STORY.falls);
    const center = mat4TransformPoint(world, aabbCenter(letter.bounds));
    const cam = props.camera();
    const at = projectToScreen(center, { camera: cam, width: WIDTH, height: HEIGHT });
    if (Number.isNaN(at.depth)) return null;
    const size = pixelSize(cam, center, 0.42, HEIGHT);
    const x0 = at.x - size * 0.5;
    const y0 = at.y - size * 0.5;
    const corner = Math.max(8, size * 0.22);
    const slotCenter = mat4TransformPoint(letter.slot, aabbCenter(letter.bounds));
    const dist = v3Dist(center, slotCenter);
    const ch = WORD[STORY.dropped] ?? "?";
    const num = String(STORY.dropped + 1).padStart(2, "0");
    return {
      shown,
      x0,
      y0,
      size,
      corner,
      label: `PIECE ${num}  "${ch}"`,
      away: `${dist.toFixed(2)} M FROM SLOT`,
    };
  };

  return (
    <AbsoluteFill>
      {() => {
        const d = data();
        if (d === null) return null;
        const family = props.monoFamily() || "IBM Plex Mono";
        const stroke = 2.5;
        return (
          <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT, opacity: d.shown }}>
            <View
              style={{
                position: "absolute",
                left: d.x0,
                top: d.y0,
                width: d.corner,
                height: d.corner,
                borderTopWidth: stroke,
                borderLeftWidth: stroke,
                borderColor: ORANGE,
              }}
            />
            <View
              style={{
                position: "absolute",
                left: d.x0 + d.size - d.corner,
                top: d.y0,
                width: d.corner,
                height: d.corner,
                borderTopWidth: stroke,
                borderRightWidth: stroke,
                borderColor: ORANGE,
              }}
            />
            <View
              style={{
                position: "absolute",
                left: d.x0,
                top: d.y0 + d.size - d.corner,
                width: d.corner,
                height: d.corner,
                borderBottomWidth: stroke,
                borderLeftWidth: stroke,
                borderColor: ORANGE,
              }}
            />
            <View
              style={{
                position: "absolute",
                left: d.x0 + d.size - d.corner,
                top: d.y0 + d.size - d.corner,
                width: d.corner,
                height: d.corner,
                borderBottomWidth: stroke,
                borderRightWidth: stroke,
                borderColor: ORANGE,
              }}
            />
            <Text
              style={{
                position: "absolute",
                left: d.x0 + d.size + 11,
                top: d.y0 + 1,
                fontFamily: family,
                fontWeight: 600,
                fontSize: 15,
                letterSpacing: 2,
                color: ORANGE,
              }}
            >
              {d.label}
            </Text>
            <Text
              style={{
                position: "absolute",
                left: d.x0 + d.size + 11,
                top: d.y0 + 22,
                fontFamily: family,
                fontWeight: 400,
                fontSize: 13,
                letterSpacing: 1.5,
                color: ORANGE,
              }}
            >
              {d.away}
            </Text>
          </View>
        );
      }}
    </AbsoluteFill>
  );
}

export function HudOverlay(props: {
  t: () => number;
  camera: () => Camera3D;
  monoFamily: () => string;
  monoBoldFamily: () => string;
}) {
  const uiOpacity = () => {
    const t = props.t();
    const b = STORY.beats;
    return smoothstep(b.lights, b.lights + 0.4, t) * (1 - smoothstep(b.end - 0.6, b.end, t));
  };

  const captionOpacity = () => smoothstep(STORY.beats.tada + 0.3, STORY.beats.tada + 0.8, props.t());

  const blackOpacity = () => {
    const t = props.t();
    const d = STORY.duration;
    return Math.max(1 - smoothstep(0, 0.4, t), smoothstep(d - 0.5, d, t));
  };

  const placedLabel = () => `${String(placedCountAt(props.t())).padStart(2, "0")} / 0${STORY.letters.length}`;

  const logLines = () => {
    const t = props.t();
    const shown = STORY.log.filter((l) => l.t <= t);
    const tail = shown.slice(Math.max(0, shown.length - 5));
    return tail.map((line, i) => {
      const chars = Math.min(Math.floor((t - line.t) * 45), line.text.length);
      const text = line.text.slice(0, chars);
      const y = 985 - (tail.length - 1 - i) * 24;
      const fade = 0.35 + (0.65 * (i + 1)) / tail.length;
      const isLast = i === tail.length - 1;
      const blinkOn = (t * 2.5) % 1 < 0.5;
      const cursor = isLast && blinkOn ? "_" : "";
      return {
        y,
        fade,
        color: line.alert ? ORANGE : INK,
        content: `> ${text}${cursor}`,
      };
    });
  };

  const regFont = () => props.monoFamily() || "IBM Plex Mono";
  const boldFont = () => props.monoBoldFamily() || regFont();

  return (
    <AbsoluteFill>
      <TrackingBracket t={props.t} camera={props.camera} monoFamily={props.monoFamily} />

      <AbsoluteFill style={{ opacity: uiOpacity() }}>
        <Text
          style={{
            position: "absolute",
            left: 95,
            top: 86,
            fontFamily: boldFont(),
            fontWeight: 600,
            fontSize: 14,
            letterSpacing: 3,
            color: INK,
          }}
        >
          OD-ARM 7.2
        </Text>
        <Text
          style={{
            position: "absolute",
            left: 95,
            top: 108,
            fontFamily: boldFont(),
            fontWeight: 600,
            fontSize: 14,
            letterSpacing: 3,
            color: INK,
            opacity: 0.5,
          }}
        >
          LAB 3  /  CELL R-07
        </Text>

        <View style={{ position: "absolute", right: 93, top: 86, alignItems: "flex-end" }}>
          <Text
            style={{
              fontFamily: boldFont(),
              fontWeight: 600,
              fontSize: 14,
              letterSpacing: 3,
              color: INK,
              textAlign: "right",
            }}
          >
            {placedLabel()}
          </Text>
          <Text
            style={{
              marginTop: 4,
              fontFamily: boldFont(),
              fontWeight: 600,
              fontSize: 14,
              letterSpacing: 3,
              color: INK,
              opacity: 0.5,
              textAlign: "right",
            }}
          >
            PIECES IN PLACE
          </Text>
        </View>

        {() =>
          logLines().map((l) => (
            <Text
              style={{
                position: "absolute",
                left: 96,
                top: l.y,
                fontFamily: regFont(),
                fontWeight: 400,
                fontSize: 15,
                letterSpacing: 1.5,
                color: l.color,
                opacity: l.fade,
              }}
            >
              {l.content}
            </Text>
          ))
        }
      </AbsoluteFill>

      <AbsoluteFill style={{ opacity: captionOpacity(), alignItems: "center" }}>
        <View
          style={{
            position: "absolute",
            left: 938,
            top: 968,
            width: 44,
            height: 2,
            backgroundColor: ORANGE,
          }}
        />
        <Text
          style={{
            position: "absolute",
            left: 3,
            top: 990,
            width: WIDTH,
            textAlign: "center",
            fontFamily: regFont(),
            fontWeight: 400,
            fontSize: 13,
            letterSpacing: 6,
            color: INK,
            opacity: 0.6,
          }}
        >
          BUILT WITH FFRAMES-3D
        </Text>
      </AbsoluteFill>

      <AbsoluteFill style={{ backgroundColor: "#000000", opacity: blackOpacity() }} />
    </AbsoluteFill>
  );
}
