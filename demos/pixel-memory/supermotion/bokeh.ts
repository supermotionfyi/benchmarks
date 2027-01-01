import { HEIGHT, WIDTH, type Rng } from "./plan";

export type BokehCircle = {
  cx: number;
  cy: number;
  r: number;
  opacity: number;
  gradient: number;
  sigma: number;
  ampX: number;
  ampY: number;
  heartX: number;
  heartY: number;
};

export const BOKEH_COUNT = 130;

const GRADIENT_COUNT = 3;
const SQRT2 = Math.SQRT2;
const GRADIENT_STOPS = [
  [
    [255, 255, 255],
    [245, 240, 224],
    [225, 199, 140],
  ],
  [
    [248, 245, 232],
    [232, 223, 192],
    [192, 176, 144],
  ],
  [
    [240, 235, 216],
    [216, 203, 168],
    [168, 152, 112],
  ],
];

const DEVIATION_1: readonly [number, number][] = [
  [0, 0],
  [2.8, 20],
  [5.3, 0],
  [7.9, -20],
  [10.4, 0],
  [13.1, 20],
  [15.7, -20],
  [18.2, 0],
  [20.9, 20],
  [23.5, 0],
  [26.1, -20],
  [28.7, 0],
];

const DEVIATION_2: readonly [number, number][] = [
  [0, 0],
  [2.3, 20],
  [4.9, 0],
  [7.2, -20],
  [9.8, 0],
  [12.1, 20],
  [14.7, -20],
  [17.3, 0],
  [19.6, 20],
  [22.2, 0],
  [24.5, -20],
  [27.1, 0],
  [29.8, 20],
  [32, 0],
];

export function heartPoint(index: number, total: number, scale: number): { x: number; y: number } {
  const t = (index / total) * 2 * Math.PI;
  const x = 16 * Math.sin(t) ** 3;
  const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - 4 * Math.cos(4 * t));
  const actualScale = scale * (HEIGHT / 50);
  return { x: WIDTH / 2 + x * actualScale, y: HEIGHT / 2 + y * actualScale };
}

function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return sign * y;
}

function createCircle(cx: number, cy: number, r: number, opacity: number, heart: { x: number; y: number }, rng: Rng): BokehCircle {
  const sizeFactor = 1 - Math.min(r / 40, 0.7);
  return {
    cx,
    cy,
    r,
    opacity,
    gradient: rng.range(0, GRADIENT_COUNT),
    sigma: r > 25 ? 8 : r > 15 ? 5 : 2,
    ampX: rng.float(-1.5, 1.5) * sizeFactor,
    ampY: rng.float(-1.5, 1.5) * sizeFactor,
    heartX: heart.x,
    heartY: heart.y,
  };
}

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

export function generateBokeh(rng: Rng, count: number): BokehCircle[] {
  const circles: BokehCircle[] = [];
  const mainCount = Math.trunc((count * 6) / 10);
  const secondaryCount = Math.trunc((count * 3) / 10);
  const randomCount = count - mainCount - secondaryCount;
  const centerY = HEIGHT / 2;
  const amplitude = 250;

  for (let i = 0; i < mainCount; i++) {
    const x = WIDTH * (i / mainCount);
    const sineOffset = amplitude * Math.sin((x / WIDTH) * 2 * Math.PI * 1.3);
    const deviation = rng.float(-amplitude * 0.3, amplitude * 0.3);
    const xWithJitter = clamp(x + rng.float((-WIDTH / mainCount) * 0.3, (WIDTH / mainCount) * 0.3), 10, WIDTH - 10);
    const y = clamp(centerY + sineOffset + deviation, 10, HEIGHT - 10);
    const wavePosition = Math.abs(sineOffset / amplitude);
    const r = wavePosition < 0.3 ? rng.float(20, 35) : wavePosition < 0.7 ? rng.float(12, 25) : rng.float(5, 15);
    const opacity = r > 25 ? rng.float(0.5, 0.7) : r > 15 ? rng.float(0.4, 0.6) : rng.float(0.3, 0.5);
    circles.push(createCircle(xWithJitter, y, r, opacity, heartPoint(i, count, 1), rng));
  }

  for (let i = 0; i < secondaryCount; i++) {
    const x = WIDTH * (i / secondaryCount) + WIDTH / (2 * secondaryCount);
    const sineOffset = amplitude * 0.8 * Math.sin((x / WIDTH) * 2 * Math.PI * 2 + 0.5);
    const deviation = rng.float(-amplitude * 0.6, amplitude * 0.6);
    const xWithJitter = clamp(x + rng.float((-WIDTH / secondaryCount) * 0.4, (WIDTH / secondaryCount) * 0.4), 10, WIDTH - 10);
    const y = clamp(centerY + sineOffset + deviation, 10, HEIGHT - 10);
    circles.push(createCircle(xWithJitter, y, rng.float(3, 20), rng.float(0.2, 0.5), heartPoint(i + mainCount, count, 1), rng));
  }

  for (let i = 0; i < randomCount; i++) {
    const sizeRoll = rng.float(0, 1);
    const r = sizeRoll > 0.9 ? rng.float(20, 30) : sizeRoll > 0.7 ? rng.float(10, 20) : rng.float(3, 10);
    circles.push(createCircle(rng.float(10, WIDTH - 10), rng.float(10, HEIGHT - 10), r, rng.float(0.2, 0.5), heartPoint(i + mainCount + secondaryCount, count, 1), rng));
  }

  return circles;
}

function loopedTimeline(points: readonly [number, number][], seconds: number): number {
  const period = points[points.length - 1][0];
  const t = seconds % period;
  for (let i = 1; i < points.length; i++) {
    if (t <= points[i][0]) {
      const [t0, v0] = points[i - 1];
      const [t1, v1] = points[i];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
    }
  }
  return points[points.length - 1][1];
}

export function bokehPositions(circles: readonly BokehCircle[], seconds: number, morph: number): number[] {
  const deviation1 = loopedTimeline(DEVIATION_1, seconds);
  const deviation2 = loopedTimeline(DEVIATION_2, seconds);
  const out: number[] = [];
  circles.forEach((circle, index) => {
    const deviation = index % 2 === 0 ? deviation1 : deviation2;
    out.push(circle.cx + (circle.heartX - circle.cx) * morph + deviation * circle.ampX);
    out.push(circle.cy + (circle.heartY - circle.cy) * morph + deviation * circle.ampY);
  });
  return out;
}

const literal = (value: number): string => {
  const text = value.toFixed(6);
  return text.replace(/\.?0+$/, "") || "0";
};

function gradientLiteral(index: number): string[] {
  return GRADIENT_STOPS[index].map((stop) => `vec3(${stop.map((channel) => literal(channel / 255)).join(", ")})`);
}

export function bokehSksl(circles: readonly BokehCircle[]): string {
  const blocks = circles
    .map((circle, index) => {
      const [c0, c1, c2] = gradientLiteral(circle.gradient);
      const edge = circle.sigma * SQRT2;
      const centerTrue = 1 - Math.exp(-(circle.r * circle.r) / (2 * circle.sigma * circle.sigma));
      const gain = (centerTrue / Math.max(erf(circle.r / edge), 1e-4)) * circle.opacity;
      const reach = circle.r + 4 * circle.sigma;
      return `  {
    float d = distance(fragCoord, uPos[${index}]);
    if (d <= ${literal(reach)}) {
      float a = 0.5 * (erfApprox((${literal(circle.r)} - d) / ${literal(edge)}) + erfApprox((${literal(circle.r)} + d) / ${literal(edge)})) * ${literal(gain)};
      if (a > 0.0005) col = mix(col, bokehFill(fragCoord, uPos[${index}], ${literal(circle.r)}, ${c0}, ${c1}, ${c2}), a);
    }
  }`;
    })
    .join("\n");
  return `uniform vec2 uPos[${circles.length}];

float erfApprox(float x) {
  float s = sign(x);
  x = abs(x);
  float t = 1.0 / (1.0 + 0.3275911 * x);
  float y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-x * x);
  return s * y;
}

vec3 bokehFill(vec2 p, vec2 c, float r, vec3 c0, vec3 c1, vec3 c2) {
  vec2 f = c - 0.2 * r;
  vec2 dir = p - f;
  float len = length(dir);
  vec2 fc = f - c;
  float b = dot(dir, fc) / max(len, 0.0001);
  float s = -b + sqrt(max(b * b - dot(fc, fc) + r * r, 0.0));
  float t = clamp(len / max(s, 0.0001), 0.0, 1.0);
  return t < 0.7 ? mix(c0, c1, t / 0.7) : mix(c1, c2, (t - 0.7) / 0.3);
}

half4 main(vec2 fragCoord) {
  float diag = clamp((fragCoord.x / ${WIDTH}.0 + fragCoord.y / ${HEIGHT}.0) * 0.5, 0.0, 1.0);
  vec3 col = vec3(0.019607843) * diag;
${blocks}
  return half4(half3(col), 1.0);
}
`;
}
