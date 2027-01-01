import { Canvas, Text, View, type CanvasRenderingContext2D } from "nsh";
import {
  Easing,
  Effects,
  Fx,
  Img,
  Video,
  breakLines,
  getSubpaths,
  loadFontFile,
  parsePath,
  pathLength,
  subpath,
  transformPath,
  useCurrentFrame,
  type AffineMatrix,
  type EasingFn,
  type PathData,
} from "supermotion";
import { EXIF_YEARS, PHOTO_DIMS, VIDEO_CLIPS } from "./catalog";
import {
  FPS,
  GOLDEN_RATIO,
  HEIGHT,
  POLAROID_BORDER,
  POLAROID_CAPTION_HEIGHT,
  TEMPO,
  ENTER_TEXT,
  WIDTH,
  polaroidBox,
  type FibonacciPlan,
  type FinalPlan,
  type ParallaxPlan,
  type PolaroidPlan,
  type SinglePlan,
  type SpiralHeapItem,
  type SpiralHeapPlan,
  type StartPlan,
  type VideoPlan,
} from "./plan";
import { SIGNATURE_DASH, SIGNATURE_DASH_OFFSET_START, SIGNATURE_PATH } from "./signature";

type Ease = EasingFn;
type Acc<T> = () => T;
type Pose = { x: number; y: number; scale: number; rotation: number; opacity: number };

const EASE_IN: Ease = Easing.bezier(0.42, 0, 1, 1);
const EASE_OUT: Ease = Easing.bezier(0, 0, 0.58, 1);
const EASE_IN_OUT: Ease = Easing.bezier(0.42, 0, 0.58, 1);
const LINEAR: Ease = (t) => t;

type Key = { start: number; end: number; from: number; to: number; ease?: Ease };

function keys(t: number, list: readonly Key[]): number {
  let value = list[0].from;
  for (const key of list) {
    if (t < key.start) break;
    if (t >= key.end) {
      value = key.to;
      continue;
    }
    value = key.from + (key.to - key.from) * (key.ease ?? EASE_IN_OUT)((t - key.start) / (key.end - key.start));
    break;
  }
  return value;
}

function springEase(config: { mass: number; stiffness: number; damping: number }): Ease {
  return (progress) => {
    const zeta = config.damping / (2 * Math.sqrt(config.stiffness * config.mass));
    const w0 = Math.sqrt(config.stiffness / config.mass);
    if (zeta < 1) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      return 1 - Math.exp(-progress * zeta * w0) * (Math.cos(progress * wd) + ((zeta * w0) / wd) * Math.sin(progress * wd));
    }
    return 1 - (1 + progress * w0) * Math.exp(-progress * w0);
  };
}

const unit = (frame: Acc<number>): number => frame() / FPS;

function box(photo: string, fit: { longSide: number } | { height: number }): { width: number; height: number } {
  const dims = PHOTO_DIMS[photo];
  const aspect = dims.width / dims.height;
  if ("height" in fit) return { width: fit.height * aspect, height: fit.height };
  return aspect > 1 ? { width: fit.longSide, height: fit.longSide / aspect } : { width: fit.longSide * aspect, height: fit.longSide };
}

const PHOTO_SHADOW = "3px 3px 16px rgba(0, 0, 0, 0.3)";

function PhotoCard(props: { photo: string; pose: Acc<Pose>; width: number; height: number; stroke: number; shadow?: boolean }) {
  const inset = props.stroke / 2;
  return (
    <View
      style={{
        position: "absolute",
        left: props.pose().x - props.width / 2 - inset,
        top: props.pose().y - props.height / 2 - inset,
        width: props.width + inset * 2,
        height: props.height + inset * 2,
        backgroundColor: "#ffffff",
        transform: `rotate(${props.pose().rotation}deg) scale(${props.pose().scale})`,
        opacity: props.pose().opacity,
        ...(props.shadow ? { boxShadow: PHOTO_SHADOW } : {}),
      }}
    >
      <Img src={`asset:/assets/photos/${props.photo}`} style={{ position: "absolute", left: inset, top: inset, width: props.width, height: props.height }} />
    </View>
  );
}

const START_FONT_SIZE = 124;
const START_LINE_HEIGHT = START_FONT_SIZE * 1.1;
const START_WIDTH = 1600;

export function StartScene(props: { plan: StartPlan }) {
  const frame = useCurrentFrame();
  const family = "Space Grotesk";
  const lines = breakLines(ENTER_TEXT, START_WIDTH, { fontFamily: family, fontSize: START_FONT_SIZE, fontWeight: 500, lineHeight: START_LINE_HEIGHT });
  const opacity = () => keys(unit(frame), [{ start: props.plan.duration - 3, end: props.plan.duration, from: 1, to: 0, ease: EASE_OUT }]);
  return (
    <View
      style={{
        position: "absolute",
        left: (WIDTH - START_WIDTH) / 2,
        top: HEIGHT * 0.3 - (lines().length * START_LINE_HEIGHT) / 2,
        width: START_WIDTH,
        alignItems: "center",
        opacity: opacity(),
      }}
    >
      {lines().map((line, index) => (
        <Text key={index} style={{ fontFamily: family, fontSize: START_FONT_SIZE, fontWeight: 500, lineHeight: START_LINE_HEIGHT, color: "#ffffff" }}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const SINGLE_BASE_SIZE = 950;

export function SinglePhotoScene(props: { plan: SinglePlan }) {
  const frame = useCurrentFrame();
  const plan = props.plan;
  const entry = TEMPO * 3;
  const center = TEMPO * 4;
  const exitStart = entry + center;
  const total = exitStart + TEMPO * 3;
  const start = plan.horizontal ? { x: WIDTH + 200, y: HEIGHT / 2 } : { x: WIDTH / 2, y: HEIGHT + 200 };
  const exit = plan.horizontal ? { x: -SINGLE_BASE_SIZE, y: HEIGHT / 2 } : { x: WIDTH / 2, y: -SINGLE_BASE_SIZE };
  const pose = (): Pose => {
    const t = unit(frame);
    return {
      x: keys(t, [
        { start: 0, end: entry, from: start.x, to: WIDTH / 2, ease: EASE_OUT },
        { start: entry, end: exitStart, from: WIDTH / 2, to: plan.main.x },
        { start: exitStart, end: total, from: plan.main.x, to: exit.x, ease: EASE_IN },
      ]),
      y: keys(t, [
        { start: 0, end: entry, from: start.y, to: HEIGHT / 2, ease: EASE_OUT },
        { start: entry, end: exitStart, from: HEIGHT / 2, to: plan.main.y },
        { start: exitStart, end: total, from: plan.main.y, to: exit.y, ease: EASE_IN },
      ]),
      scale: keys(t, [
        { start: 0, end: entry, from: 0.9, to: 1, ease: EASE_OUT },
        { start: entry, end: exitStart, from: 1, to: plan.mainScale },
        { start: exitStart, end: total, from: plan.mainScale, to: plan.exitScale, ease: EASE_IN },
      ]),
      rotation: keys(t, [
        { start: 0, end: entry, from: plan.entryRotation, to: 0, ease: EASE_OUT },
        { start: entry, end: entry + center * 0.5, from: 0, to: plan.mainRotate },
        { start: entry + center * 0.5, end: exitStart, from: plan.mainRotate, to: 1 },
        { start: exitStart, end: total, from: 1, to: plan.exitRotation, ease: EASE_IN },
      ]),
      opacity: 1,
    };
  };
  const size = box(plan.photo, { longSide: SINGLE_BASE_SIZE });
  return <PhotoCard photo={plan.photo} pose={pose} width={size.width} height={size.height} stroke={48} />;
}

export function FibonacciScene(props: { plan: FibonacciPlan }) {
  const frame = useCurrentFrame();
  const plan = props.plan;
  const pose = (): Pose => {
    const t = unit(frame);
    if (t < plan.fadeIn) {
      const p = t / plan.fadeIn;
      return { x: WIDTH / 2, y: HEIGHT / 2, scale: 0.7 + 0.3 * p, rotation: 0, opacity: p };
    }
    if (t < plan.fadeIn + plan.center) return { x: WIDTH / 2, y: HEIGHT / 2, scale: 1, rotation: 0, opacity: 1 };
    const p = (t - plan.fadeIn - plan.center) / plan.spiralOut;
    const growth = p ** 0.8;
    const theta = plan.direction * p ** 0.6 * plan.revolutions * 2 * Math.PI;
    const b = Math.log(GOLDEN_RATIO) / (2 * Math.PI);
    const spiralRadius = (plan.maxRadius * Math.exp(b * Math.abs(theta)) * growth) / Math.exp(b * plan.revolutions * 2 * Math.PI);
    const blend = p ** 0.3;
    const radius = 0.1 * (1 - blend) + spiralRadius * blend;
    return {
      x: WIDTH / 2 + radius * Math.cos(theta),
      y: HEIGHT / 2 + radius * Math.sin(theta),
      scale: 1 - 0.9 * p,
      rotation: plan.direction * p * 25,
      opacity: Math.min(Math.max(1 - p ** 0.7, 0), 1),
    };
  };
  const size = box(plan.photo, { longSide: plan.base });
  return <PhotoCard photo={plan.photo} pose={pose} width={size.width} height={size.height} stroke={24} shadow />;
}

type PolaroidState = { x: number; y: number; rotation: number; opacity: number; development: number };

function PolaroidCard(props: { photo: string; state: Acc<PolaroidState> }) {
  const indie = loadFontFile("assets/media/IndieFlower-Regular.ttf");
  const { photoWidth, photoHeight, polaroidWidth, polaroidHeight } = polaroidBox(props.photo);
  const year = EXIF_YEARS[props.photo] ?? "";
  return (
    <View
      style={{
        position: "absolute",
        left: props.state().x,
        top: props.state().y,
        width: polaroidWidth,
        height: polaroidHeight,
        transform: `rotate(${props.state().rotation}deg)`,
        opacity: props.state().opacity,
        backgroundColor: "#ffffff",
        borderRadius: 2,
        borderWidth: 1,
        borderColor: "#e9e9e9",
        boxShadow: "5px 5px 20px rgba(0, 0, 0, 0.3)",
      }}
    >
      <View style={{ position: "absolute", left: POLAROID_BORDER, top: POLAROID_BORDER, width: photoWidth, height: photoHeight, backgroundColor: "#f0f0f0" }} />
      <Img src={`asset:/assets/photos/${props.photo}`} style={{ position: "absolute", left: POLAROID_BORDER, top: POLAROID_BORDER, width: photoWidth, height: photoHeight }} />
      <View style={{ position: "absolute", left: POLAROID_BORDER, top: POLAROID_BORDER, width: photoWidth, height: photoHeight, backgroundColor: "#ffffff", opacity: 1 - props.state().development }} />
      <View
        style={{
          position: "absolute",
          left: 0,
          top: polaroidHeight - POLAROID_CAPTION_HEIGHT + 5,
          width: polaroidWidth,
          height: POLAROID_CAPTION_HEIGHT,
          alignItems: "center",
          opacity: props.state().development,
        }}
      >
        <Text style={{ lineHeight: POLAROID_CAPTION_HEIGHT, fontFamily: indie(), fontSize: 44, color: "#333333" }}>{year}</Text>
      </View>
    </View>
  );
}

export function PolaroidScene(props: { plan: PolaroidPlan }) {
  const frame = useCurrentFrame();
  const plan = props.plan;
  return (
    <>
      {plan.items.map((item, index) => {
        const photo = plan.photos[index];
        const dropStart = item.startTime - 0.5;
        const dropEnd = item.startTime + 0.5;
        const blowOut = plan.total + 0.5;
        const state = (): PolaroidState => {
          const t = unit(frame);
          return {
            x: keys(t, [
              { start: dropStart, end: dropEnd, from: item.topLeft.x, to: item.topLeft.x, ease: EASE_OUT },
              { start: dropEnd, end: plan.total, from: item.topLeft.x, to: item.last.x },
              { start: plan.total, end: blowOut, from: item.last.x, to: item.exit.x, ease: EASE_IN },
            ]),
            y: keys(t, [
              { start: dropStart, end: dropEnd, from: -plan.layoutHeight, to: item.topLeft.y, ease: EASE_OUT },
              { start: dropEnd, end: plan.total, from: item.topLeft.y, to: item.last.y },
              { start: plan.total, end: blowOut, from: item.last.y, to: item.exit.y, ease: EASE_IN },
            ]),
            rotation: keys(t, [
              { start: dropStart, end: dropEnd, from: 0, to: item.rotation, ease: EASE_OUT },
              { start: dropEnd, end: plan.total, from: item.rotation, to: item.last.rotation },
              { start: plan.total, end: blowOut, from: item.last.rotation, to: item.last.rotation, ease: EASE_IN },
            ]),
            opacity: keys(t, [{ start: dropStart, end: dropEnd, from: 0, to: 1, ease: EASE_OUT }]),
            development: keys(t, [{ start: item.startTime, end: item.startTime + TEMPO * 2, from: 0, to: 1, ease: EASE_OUT }]),
          };
        };
        return <PolaroidCard key={index} photo={photo} state={state} />;
      })}
    </>
  );
}

const HEAP_BASE_SIZE = 1000;
const HEAP_ANIMATION_SECONDS = TEMPO * 4;

function HeapCard(props: { photo: string; item: SpiralHeapItem; plan: SpiralHeapPlan }) {
  const frame = useCurrentFrame();
  const item = props.item;
  const ease = springEase(item.spring);
  const animationEnd = item.startTime + HEAP_ANIMATION_SECONDS;
  const flyOut = props.plan.total - 0.5;
  const coordinate = (t: number, axis: "x" | "y", settle: number, exit: number): number =>
    keys(t, [
      { start: item.startTime, end: animationEnd, from: item.from[axis], to: item.final[axis], ease },
      { start: animationEnd, end: flyOut, from: item.final[axis], to: settle },
      { start: flyOut, end: props.plan.total, from: settle, to: exit },
    ]);
  const pose = (): Pose => {
    const t = unit(frame);
    return {
      x: coordinate(t, "x", item.settle.x, item.exit.x),
      y: coordinate(t, "y", item.settle.y, item.exit.y),
      scale: keys(t, [
        { start: item.startTime, end: animationEnd, from: 0.1, to: 1, ease },
        { start: animationEnd, end: flyOut, from: 1, to: item.settle.scale },
        { start: flyOut, end: props.plan.total, from: item.settle.scale, to: item.exit.scale },
      ]),
      rotation: keys(t, [
        { start: item.startTime, end: animationEnd, from: item.entryRotation, to: item.finalRotation, ease: EASE_OUT },
        { start: animationEnd, end: flyOut, from: item.finalRotation, to: item.finalRotation + item.rotationDrift },
        { start: flyOut, end: props.plan.total, from: item.finalRotation + item.rotationJump, to: item.finalRotation + item.rotationExit, ease: EASE_IN },
      ]),
      opacity: keys(t, [
        { start: item.startTime, end: item.startTime + TEMPO * 0.8, from: 0, to: 1, ease: EASE_OUT },
        { start: flyOut, end: props.plan.total, from: 1, to: 0, ease: EASE_IN },
      ]),
    };
  };
  const size = box(props.photo, { longSide: HEAP_BASE_SIZE });
  return <PhotoCard photo={props.photo} pose={pose} width={size.width} height={size.height} stroke={24} shadow />;
}

export function SpiralHeapScene(props: { plan: SpiralHeapPlan }) {
  return (
    <>
      {props.plan.items.map((item, index) => (
        <HeapCard key={index} photo={props.plan.photos[index]} item={item} plan={props.plan} />
      ))}
    </>
  );
}

const PARALLAX_ROW_HEIGHT = 400;
const PARALLAX_BG_HEIGHT = 350;
const PARALLAX_MAIN_HEIGHT = 800;

function BgPhoto(props: { photo: string; centerX: number; rowTop: number; scroll: Acc<number> }) {
  const size = box(props.photo, { height: PARALLAX_BG_HEIGHT });
  return (
    <Img
      src={`asset:/assets/photos/${props.photo}`}
      style={{ position: "absolute", left: props.centerX - size.width * 0.6, top: props.rowTop - props.scroll() - size.height * 0.1, width: size.width * 1.2, height: size.height * 1.2, opacity: 0.85 }}
    />
  );
}

function MainPhoto(props: { photo: string; rowTop: number; scroll: Acc<number> }) {
  const size = box(props.photo, { height: PARALLAX_MAIN_HEIGHT });
  const pose = (): Pose => ({ x: WIDTH / 2, y: props.rowTop - props.scroll() + PARALLAX_MAIN_HEIGHT / 2, scale: 1, rotation: 0, opacity: 1 });
  return <PhotoCard photo={props.photo} pose={pose} width={size.width} height={size.height} stroke={48} />;
}

export function ParallaxScene(props: { plan: ParallaxPlan }) {
  const frame = useCurrentFrame();
  const plan = props.plan;
  const mainKeys: Key[] = [
    { start: 0, end: plan.enter - plan.pause, from: -HEIGHT, to: 0, ease: EASE_OUT },
    ...plan.main.map((_, index): Key => ({ start: index * TEMPO * 4 + plan.pause + plan.enter, end: (index + 1) * TEMPO * 4 - plan.pause, from: index * HEIGHT, to: (index + 1) * HEIGHT })),
  ];
  const mainTotal = plan.main.length * TEMPO * 4 - plan.pause;
  const bgScroll = () => keys(unit(frame), [{ start: 0, end: mainTotal + plan.bgExtra, from: -HEIGHT, to: (plan.bg.length + 2) * PARALLAX_ROW_HEIGHT, ease: LINEAR }]);
  const mainScroll = () => keys(unit(frame), mainKeys);
  return (
    <>
      {plan.bg.map((photo, index) => (
        <BgPhoto key={index} photo={photo} centerX={(index % 2 === 0 ? 0.75 : 0.25) * WIDTH} rowTop={index === 0 ? PARALLAX_ROW_HEIGHT / 3 : index * PARALLAX_ROW_HEIGHT} scroll={bgScroll} />
      ))}
      {plan.main.map((photo, index) => (
        <MainPhoto key={index} photo={photo} rowTop={index * HEIGHT + (HEIGHT - PARALLAX_MAIN_HEIGHT) / 2} scroll={mainScroll} />
      ))}
    </>
  );
}

export function VideoScene(props: { plan: VideoPlan }) {
  const frame = useCurrentFrame();
  const plan = props.plan;
  const info = VIDEO_CLIPS[plan.clip];
  const duration = (plan.end - plan.start) / FPS;
  const opacity = () => {
    const t = unit(frame);
    return t < 0.5 ? keys(t, [{ start: 0, end: 0.5, from: 0, to: 1, ease: EASE_IN }]) : keys(t, [{ start: duration - 0.5, end: duration, from: 1, to: 0, ease: EASE_OUT }]);
  };
  const scaleFactor = info.height / HEIGHT;
  const scaledWidth = info.width / scaleFactor;
  const left = (WIDTH - scaledWidth) / 2;
  const src = `assets/photos/${plan.clip}`;
  return (
    <>
      {info.height > info.width ? (
        <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT, opacity: opacity() * 0.7 }}>
          <Effects chain={[Fx.blur(60)]}>
            <Video src={src} muted resizeMode="cover" style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }} />
          </Effects>
        </View>
      ) : null}
      <View style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT, opacity: opacity() }}>
        <Video src={src} resizeMode="fill" style={{ position: "absolute", left, top: 0, width: scaledWidth, height: HEIGHT }} />
      </View>
    </>
  );
}

const SIGNATURE_SCALE = (443 * 2) / 483;
const SIGNATURE_LEFT = WIDTH / 2 - 443;
const SIGNATURE_TOP = (HEIGHT - 115 * SIGNATURE_SCALE) / 2;
const SIGNATURE_STROKE = 9 * SIGNATURE_SCALE;
const SIGNATURE_MATRIX: AffineMatrix = [SIGNATURE_SCALE, 0, 0, SIGNATURE_SCALE, SIGNATURE_LEFT - 20 * SIGNATURE_SCALE, SIGNATURE_TOP];
const SIGNATURE_CONTOURS = getSubpaths(parsePath(SIGNATURE_PATH));
const SIGNATURE_LENGTHS = SIGNATURE_CONTOURS.map(pathLength);

function dashWindows(length: number, offset: number): [number, number][] {
  const [on, off] = SIGNATURE_DASH;
  const period = on + off;
  const phase = ((offset % period) + period) % period;
  const windows: [number, number][] = [];
  for (let k = -1; k * period - phase < length; k++) {
    const from = Math.max(0, k * period - phase);
    const to = Math.min(length, k * period - phase + on);
    if (to > from) windows.push([from, to]);
  }
  return windows;
}

function strokeData(cx: CanvasRenderingContext2D, data: PathData): void {
  cx.beginPath();
  for (const sub of data) {
    cx.moveTo(sub.x, sub.y);
    for (const [c1x, c1y, c2x, c2y, x, y] of sub.curves) cx.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
    if (sub.closed) cx.closePath();
  }
  cx.stroke();
}

export function FinalScene(props: { plan: FinalPlan }) {
  const frame = useCurrentFrame();
  return (
    <Canvas
      style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: HEIGHT }}
      draw={(cx) => {
        const progress = Math.min(Math.max(unit(frame) / props.plan.duration, 0), 1);
        const offset = SIGNATURE_DASH_OFFSET_START * (1 - progress);
        cx.clearRect(0, 0, WIDTH, HEIGHT);
        cx.strokeStyle = "#ffffff";
        cx.lineWidth = SIGNATURE_STROKE;
        cx.lineCap = "round";
        SIGNATURE_CONTOURS.forEach((contour, index) => {
          for (const [from, to] of dashWindows(SIGNATURE_LENGTHS[index], offset)) {
            strokeData(cx, transformPath(subpath(contour, from, to), SIGNATURE_MATRIX));
          }
        });
      }}
    />
  );
}
