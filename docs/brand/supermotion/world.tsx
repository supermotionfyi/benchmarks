import { View } from "nsh";
import { RuntimeShader } from "supermotion";
import { drawFigure, svgPen, type Look } from "./lib/ink";
import { build, type P } from "./lib/rig";
import { runner, STRIDE } from "./lib/run";
import { sksl, TILE } from "./lib/shader";

export const STEPS = 6;
const LAPS = 2;
const SHOT = { x: 0.735, feet: 0.8, z: 0.7, eye: 170 };
const SCENERY = 2100;

export type Frame = { left: number; top: number; width: number };
type Props = { look: Look; frame: Frame; lap: number; surge: number; blur: number; tear?: P[]; shift?: number; calm?: [number, number, number, number] };

function draw({ look, frame, lap, surge, blur, tear, shift = 0, calm }: Props) {
  const width = frame.width, height = (width * 9) / 16, unit = height / 1080;
  const { z, eye } = SHOT, feet = SHOT.feet * 1080, horizon = feet - eye * z;
  const body = runner(1.5 + lap * STEPS);
  const hip: P = [SHOT.x * 1920 + surge / unit, feet + body.y * z];
  const pen = svgPen();
  drawFigure(pen, build(body.pose, hip, z), look, z);
  const art = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width * 2 + '" height="' + height * 2 + '"><g transform="scale(' + unit * 2 + ')" shape-rendering="crispEdges">' + pen.art() + "</g></svg>";
  const plate = (kind: string, tile: "mirror" | "repeat") => ({ src: "assets/plates/" + kind + "-" + look + ".webp", tile, coords: "pixels" as const });
  return (
    <View style={{ position: "absolute", left: frame.left, top: frame.top, width, height }}>
      <RuntimeShader
        source={sksl(look, (tear ?? [[0, 0], [0, 1]]).map(([x, y]): P => [(x - frame.left) / unit, (y - frame.top) / unit]))}
        width={width}
        height={height}
        uniforms={{
          unit, fit: Math.min(1, 860 / horizon), scenery: SCENERY, blur, lift: Math.max(0, 1 - Math.max(0, -414 - body.y) / 420),
          grain: (LAPS * TILE) / (STEPS * STRIDE), mid: [960, 540], hip, cut: [shift / unit, tear ? 1 : 0],
          calm: calm ? calm.map((v, i) => (v - (i % 2 ? frame.top : frame.left)) / unit) : [0, 0, 0, 0], hush: calm ? 0.8 : 0,
          cam: [SCENERY + lap * STEPS * STRIDE, eye, horizon, z],
        }}
        images={{
          sky: plate("sky", "mirror"),
          near: plate("near", "repeat"),
          tile: plate("floor", "repeat"),
          code: { svg: art, width: width * 2, height: height * 2, filter: "nearest", coords: "pixels" },
        }}
      />
    </View>
  );
}

export const World = (props: Props) => <>{() => draw(props)}</>;
