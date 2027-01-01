import { mount } from "nsh";
import { AbsoluteFill, Circle, Composition, Video, useMediaInfo, type MediaInfo } from "supermotion";
import clip from "./assets/anamorphic.mp4";

const WIDTH = 1280;
const HEIGHT = 720;
const FPS = 30;
const DURATION_S = 1;
const RING_RADIUS = 280;
const RING_COLOR = "#f43f5e";
const RING_STROKE = 4;

function fittedBox(media: MediaInfo | null) {
  const width = media === null ? WIDTH : (media.width * HEIGHT) / media.height;
  return { left: (WIDTH - width) / 2, top: 0, width, height: HEIGHT };
}

function AnamorphicVideo() {
  const info = useMediaInfo(clip);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <Video src={clip} muted style={{ position: "absolute", ...fittedBox(info()) }} />
      <Circle cx={WIDTH / 2} cy={HEIGHT / 2} radius={RING_RADIUS} stroke={RING_COLOR} strokeWidth={RING_STROKE} />
    </AbsoluteFill>
  );
}

mount(() => (
  <Composition
    id="anamorphic-video"
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={DURATION_S * FPS}
    background="#000000"
    component={AnamorphicVideo}
  />
));
