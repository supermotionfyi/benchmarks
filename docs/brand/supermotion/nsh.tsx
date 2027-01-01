import { mount, Text } from "nsh";
import { AbsoluteFill, Composition, Img, Svg, useCurrentFrame, useVideoConfig } from "supermotion";
import onest550 from "./assets/fonts/onest-550.ttf";
import onest600 from "./assets/fonts/onest-600.ttf";
import onest650 from "./assets/fonts/onest-650.ttf";
import logoDark from "./assets/logo-dark.svg";
import logoLight from "./assets/logo.svg";
import type { P } from "./lib/rig";
import { World, type Frame } from "./world";

type Layout = {
  world: Frame;
  runner: number;
  tear: P[];
  edge: number;
  name: { left: number; top: number; logo: number; gap: number; size: number; drop: number };
  title: { left: number; top: number; size: number };
  note?: { left: number; top: number; size: number; text: string };
  calm?: [number, number, number, number];
};
type Props = { dark: boolean; layout: "wide" | "phone" | "social" };

const LAYOUTS: Record<Props["layout"], Layout> = {
  wide: {
    world: { left: 0, top: -200, width: 1600 },
    runner: 50,
    tear: [[1340, -20], [1255, 95], [1312, 190], [1230, 275], [1286, 360], [1170, 450], [1225, 560]],
    edge: 13,
    name: { left: 72, top: 150, logo: 84, gap: 20, size: 58, drop: -4 },
    title: { left: 70, top: 240, size: 156 },
  },
  phone: {
    world: { left: -302.4, top: -25.92, width: 1152 },
    runner: 0,
    tear: [[700, -20], [626, 134], [664, 224], [602, 304], [640, 394], [556, 484], [596, 604]],
    edge: 10,
    name: { left: 40, top: 34, logo: 54, gap: 12, size: 40, drop: 0 },
    title: { left: 38, top: 91, size: 82 },
  },
  social: {
    world: { left: -237.5, top: -142.5, width: 1520 },
    runner: 0,
    tear: [[1000, -20], [905, 110], [970, 230], [880, 330], [950, 430], [820, 530], [880, 660]],
    edge: 12,
    name: { left: 64, top: 60, logo: 66, gap: 16, size: 44, drop: -3 },
    title: { left: 61, top: 145, size: 110 },
    note: { left: 64, top: 490, size: 34, text: "Render time, memory and disk space\nfor four tools that turn code into video" },
    calm: [44, 490, 676, 590],
  },
};
const SWEEP = 120;
const SURGE = 30;
const BLUR = 44;

function Banner(props: Props) {
  const frame = useCurrentFrame(), { width, height, durationInFrames } = useVideoConfig();
  const { world, runner, tear, edge, name, title, note, calm } = LAYOUTS[props.layout];
  const ink = props.dark ? "#f4f1ff" : "#241318";
  const lap = () => frame() / durationInFrames;
  const turn = () => lap() * Math.PI * 2;
  const shift = () => -SWEEP * Math.sin(turn());
  const shot = () => ({ frame: world, lap: lap(), surge: runner + SURGE * (0.5 - 0.5 * Math.cos(turn())), blur: durationInFrames > 1 ? BLUR : 0, calm });
  const torn = () =>
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '"><polyline points="' + tear.map(([x, y]) => x + shift() + "," + y).join(" ") +
    '" fill="none" stroke="#fff6df" stroke-width="' + edge + '" stroke-linejoin="miter"/></svg>';
  return (
    <AbsoluteFill>
      {() => <World look={props.dark ? "pencil" : "paper"} {...shot()} />}
      {() => <World look="blueprint" {...shot()} tear={tear} shift={shift()} />}
      <Svg style={{ position: "absolute", left: 0, top: 0, width, height }} width={width} height={height} src={torn} />
      <Img src={props.dark ? logoDark : logoLight} style={{ position: "absolute", left: name.left, top: name.top, width: (name.logo * 600) / 660, height: name.logo }} />
      <Text style={{ position: "absolute", left: name.left + (name.logo * 600) / 660 + name.gap, top: name.top + name.drop, fontFamily: onest600, fontSize: name.size, lineHeight: name.logo, letterSpacing: name.size * -0.035, color: ink }}>supermotion</Text>
      <Text style={{ position: "absolute", left: title.left, top: title.top, fontFamily: onest650, fontSize: title.size, lineHeight: title.size * 1.1, letterSpacing: title.size * -0.055, color: ink }}>Benchmarks</Text>
      {note && <Text style={{ position: "absolute", left: note.left, top: note.top, fontFamily: onest550, fontSize: note.size, lineHeight: note.size * 1.35, letterSpacing: note.size * -0.024, color: ink }}>{note.text}</Text>}
    </AbsoluteFill>
  );
}

const still = { fps: 25, durationInFrames: 1, component: Banner };
const loop = { ...still, durationInFrames: 100 };
const wide = { width: 1600, height: 540 }, phone = { width: 800, height: 560 };

mount(() => (
  <>
    <Composition id="banner-light" {...wide} {...loop} defaultProps={{ dark: false, layout: "wide" } as Props} />
    <Composition id="banner-dark" {...wide} {...loop} defaultProps={{ dark: true, layout: "wide" } as Props} />
    <Composition id="banner-light-phone" {...phone} {...still} defaultProps={{ dark: false, layout: "phone" } as Props} />
    <Composition id="banner-dark-phone" {...phone} {...still} defaultProps={{ dark: true, layout: "phone" } as Props} />
    <Composition id="social-preview" width={1280} height={640} {...still} defaultProps={{ dark: true, layout: "social" } as Props} />
  </>
));
