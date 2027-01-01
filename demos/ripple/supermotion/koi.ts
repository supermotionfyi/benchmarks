import {
  CENTER,
  GOLD,
  LIGHT,
  Path,
  type Pt,
  type Style,
  dot,
  fmt,
  glint,
  handle,
  len,
  noise,
  pick,
  smoothstep,
  spline,
  stroke,
  turn90,
} from "./drawing";

const PI = Math.PI;
const TAU = Math.PI * 2;

const FLANK: readonly Pt[] = [
  [0, 0],
  [3, 19],
  [15, 34],
  [38, 49],
  [68, 60],
  [113, 77],
  [158, 85],
  [206, 83],
  [252, 76],
  [316, 62],
  [375, 46],
  [430, 29],
  [478, 20],
  [506, 20],
  [520, 13],
];
const NOSE = 11;
const OUTLINE_LEN = 2 * FLANK.length - 1;

const RED_SPOTS: readonly (readonly [number, number, number, number])[] = [
  [60, -5, 52, 46],
  [169, 50, 65, 68],
  [214, -43, 58, 45],
  [314, -8, 47, 72],
  [400, 32, 34, 28],
  [450, -15, 19, 22],
];
const GOLDEN_SPOTS: readonly (readonly [number, number, number, number])[] = [
  [85, 47, 57, 36],
  [128, -54, 32, 36],
  [189, 3, 49, 102],
  [279, 62, 39, 40],
  [320, -47, 48, 46],
  [406, -8, 37, 49],
  [484, 11, 16, 22],
];
const SCALE_COLORS: readonly (readonly [string, number])[] = [
  [LIGHT, 0.53],
  ["#813329", 0.19],
  ["#ef9f39", 0.45],
];

export type Coat = "red" | "gold";

export class Koi {
  readonly coat: Coat;
  readonly orbit: number;
  readonly beat: number;
  readonly scale: number;
  readonly spine: Pt[];

  constructor(coat: Coat, orbit: number) {
    const offset = coat === "gold" ? 1 : 0;
    this.coat = coat;
    this.orbit = orbit;
    this.scale = 1 - 0.095 * offset;
    this.beat = orbit * 8 + 1.8 * offset + 0.72 * Math.sin(2 * orbit + 0.3 * offset);
    let angle = orbit - 0.95 + offset * PI + 0.24 * Math.sin(2 * orbit + 0.85 * offset);
    const route = (a: number): Pt => {
      const radius = 302 + 57 * Math.sin(2 * a + 1.1 + 1.8 * offset) + 24 * Math.sin(3 * a - offset);
      return [CENTER[0] + radius * Math.cos(a), CENTER[1] + (radius + 76) * Math.sin(a)];
    };
    const spine: Pt[] = [];
    for (let x = 1 - NOSE; x < 890; x++) {
      const p = route(angle);
      const step = [route(angle - 0.002)[0] - p[0], route(angle - 0.002)[1] - p[1]];
      const distance = len(step);
      const amplitude = 3 + 49 * smoothstep((x - 105) / 590);
      const wave = amplitude * Math.sin(this.beat - x * 0.0105);
      spine.push([p[0] + turn90(step)[0] * (wave / distance), p[1] + turn90(step)[1] * (wave / distance)]);
      angle -= (0.002 * this.scale) / distance;
    }
    this.spine = spine;
  }

  private at(x: number, y: number): Pt {
    const index = Math.min(Math.max(x + NOSE, 1), this.spine.length - 2);
    const i = Math.floor(index);
    const a = this.spine[i];
    const b = this.spine[i + 1];
    const c = this.spine[i - 1];
    const tangent = [(b[0] - c[0]) * 0.5, (b[1] - c[1]) * 0.5];
    const normal = turn90(tangent);
    const lateral = (y * this.scale) / len(tangent);
    const fract = index - i;
    return [a[0] + tangent[0] * fract + normal[0] * lateral, a[1] + tangent[1] * fract + normal[1] * lateral];
  }

  private shape(knots: readonly (readonly [number, number])[], closed: boolean): string {
    return spline(
      knots.map(([x, y]) => this.at(x, y)),
      closed,
    );
  }

  private outline(): Pt[] {
    const outline: Pt[] = [];
    for (let i = 0; i < OUTLINE_LEN; i++) {
      const [x, y] = FLANK[Math.min(i, OUTLINE_LEN - i)];
      outline.push(this.at(x, i < FLANK.length ? y : -y));
    }
    return outline;
  }

  clip(): string {
    const d = spline(this.outline(), true);
    const id = this.coat === "red" ? "red" : "gold";
    return `<clipPath id="${id}"><path id="${id}-koi" d="${d}"/></clipPath>`;
  }

  draw(style: Style): string {
    const red = this.coat === "red";
    const body = red ? "#red-koi" : "#gold-koi";
    const clip = red ? "url(#red)" : "url(#gold)";
    const shade = red ? "#9a3851" : "#94280e";
    const painted = style === "paint";
    let fill: string;
    let edge: string;
    let silk: string;
    if (!painted) {
      fill = "#072339";
      edge = LIGHT;
      silk = "#143449";
    } else if (red) {
      fill = "#fff7e3";
      edge = "#814138";
      silk = "url(#silk)";
    } else {
      fill = "#ffbb3c";
      edge = "#713523";
      silk = "url(#amber)";
    }
    return (
      (painted ? shadow(body) : "") +
      this.fins(-1, silk) +
      this.fins(1, silk) +
      `<use href="${body}" fill="${fill}" stroke="${edge}" stroke-width="3"/>` +
      `<g clip-path="${clip}">` +
      this.spots(style) +
      this.scales(style) +
      (painted ? glaze(body, shade) : "") +
      this.freckles() +
      this.face(style, edge) +
      "</g>" +
      this.dorsal(pick(style, silk, fill), edge) +
      this.barbels() +
      (painted ? this.highlights() : this.handles())
    );
  }

  private fins(side: number, silk: string): string {
    return (
      this.wake(side) +
      this.fin(side, silk, [118, 58], 176, 106) +
      this.fin(side, silk, [301, 47], 108, 52) +
      this.fin(side, silk, [395, 30], 62, 25) +
      this.tail(side, silk)
    );
  }

  private wake(side: number): string {
    const count = side > 0 ? 4 : 2;
    let out = "";
    for (let i = 0; i < count; i++) {
      const knots: Pt[] = [];
      for (let j = 0; j < 22; j++) {
        const x = 50 + i * 47 + j * (24 + i * 3);
        const spread = 78 + 28 * i + 75 * smoothstep(x / 285) + 10 * Math.sin(x * 0.021 + this.orbit * 3);
        const base = this.at(x, 0);
        const radial = [base[0] - CENTER[0], base[1] - CENTER[1]];
        const k = 1 + (side * spread) / Math.max(len(radial), 285);
        knots.push([CENTER[0] + radial[0] * k, CENTER[1] + radial[1] * k]);
      }
      out += stroke(spline(knots, false), i === 1 ? GOLD : "#affff5", 1.35, 0.27);
    }
    return out;
  }

  private fin(side: number, silk: string, at: readonly [number, number], length: number, span: number): string {
    const [x, y] = at;
    const flap = Math.sin(this.beat + side + x * 0.01);
    const rim = (t: number): Pt => [
      x + length * (1 - 0.58 * t + 0.045 * Math.sin(t * 21) * t) - flap * 13,
      side * (y + span * (0.84 - 0.65 * t + 0.25 * Math.sin(t * PI) + 0.2 * flap)),
    ];
    const knots: Pt[] = [
      this.at(x, y * side),
      this.at(x + length * 0.15, (y + span * 0.44) * side),
      this.at(x + length * 0.54, (y + span * (0.88 + 0.12 * flap)) * side),
    ];
    for (let i = 0; i <= 16; i++) {
      const [rx, ry] = rim(i / 16);
      knots.push(this.at(rx, ry));
    }
    knots.push(this.at(x + 40, y * side));
    let rays = "";
    for (let i = 1; i <= 9; i++) {
      const t = i / 11;
      const end = rim(t);
      const bend = end[1] * 0.55 + side * (0.45 * y + span * 0.15 * (1 - t));
      const ray = this.shape(
        [
          [x + 21 * t, side * y],
          [x + length * 0.38, bend],
          end,
        ],
        false,
      );
      rays += stroke(ray, i % 3 === 0 ? GOLD : LIGHT, 1.3, 0.65);
    }
    return `<path d="${spline(knots, true)}" fill="${silk}" stroke="${LIGHT}" stroke-width="1.9" opacity=".91"/>${rays}`;
  }

  private tail(side: number, silk: string): string {
    const point = (across: number, along: number): Pt => {
      const tip = 805 - 174 * across + 6 * Math.sin(across * 28) + 18 * Math.cos(this.beat + side);
      const x = 495 + along * (tip - 495);
      const width = 17 + 81 * smoothstep((x - 494) / 190) - 25 * smoothstep((x - 675) / 127);
      const flutter = 9 * Math.sin(this.beat - x * 0.02 + side) * along;
      return this.at(x, side * (1 - across) * (width + flutter));
    };
    const ray = (t: number): Pt[] => {
      const pts: Pt[] = [];
      for (let i = 0; i < 9; i++) pts.push(point(t, i / 8));
      return pts;
    };
    const knots = [...ray(0)];
    for (let i = 1; i < 24; i++) knots.push(point(i / 24, 1));
    knots.push(...ray(1).reverse());
    let rays = "";
    for (let i = 0; i < 14; i++) {
      rays += stroke(spline(ray(i / 15), false), i % 4 === 0 ? GOLD : LIGHT, i % 4 === 0 ? 2.1 : 1.1, 0.7);
    }
    return `<path d="${spline(knots, true)}" fill="${silk}" stroke="${LIGHT}" stroke-width="1.6" opacity=".93"/>${rays}`;
  }

  private spots(style: Style): string {
    const red = this.coat === "red";
    const spots = red ? RED_SPOTS : GOLDEN_SPOTS;
    const pigment = red ? "url(#scarlet)" : "url(#sumi)";
    const offset = red ? 0 : 1;
    let out = "";
    spots.forEach(([x, y, rx, ry], i) => {
      const knots: Pt[] = [];
      for (let j = 0; j < 44; j++) {
        const angle = (j * TAU) / 44;
        const radius =
          1 +
          0.15 * Math.sin(3 * angle + i) +
          0.097 * Math.cos(5 * angle - offset) +
          0.058 * Math.sin(13 * angle) +
          0.03 * Math.cos(19 * angle);
        knots.push(this.at(x + rx * radius * Math.cos(angle), y + ry * radius * Math.sin(angle)));
      }
      out += `<path d="${spline(knots, true)}" fill="${pick(style, pigment, "#1b4655")}" stroke="${pick(style, "none", GOLD)}" stroke-width="1.2"/>`;
    });
    return out;
  }

  private scales(style: Style): string {
    const paths: [Path, Path, Path] = [new Path(), new Path(), new Path()];
    for (let row = 0; row < 24; row++) {
      const x = 145 + row * 15;
      const width = 94 - Math.max(x - 220, 0) * 0.22;
      for (let col = -5; col <= 5; col++) {
        const y = (2 * col + (row % 2)) * 11.5;
        if (Math.abs(y) <= width) {
          const index = Math.floor(noise(row * 11 + col) * 3);
          const path = paths[Math.min(index, 2)];
          path.moveTo(this.at(x, y - 11.5)).quadTo(this.at(x + 31, y), this.at(x, y + 11.5));
        }
      }
    }
    return paths
      .map((path, i) => {
        const paint = SCALE_COLORS[i];
        const [color, alpha] = pick(style, paint, [GOLD, 0.55] as const);
        return stroke(path.toString(), color, 1.65, alpha);
      })
      .join("");
  }

  private freckles(): string {
    let out = "";
    for (let i = 0; i < 105; i++) {
      const p = this.at(32 + noise(i + 340) * 459, (noise(i + 635) - 0.5) * 145);
      const size = 0.5 + 3.4 * Math.pow(noise(i + 75), 4);
      out += dot(p, size, i % 2 === 0 ? LIGHT : GOLD, 0.6);
    }
    return out;
  }

  private face(style: Style, edge: string): string {
    const cheek = this.shape(
      [
        [30, -13],
        [62, -29],
        [123, -38],
        [170, -33],
        [128, -26],
        [88, -24],
      ],
      true,
    );
    const mouth = this.shape(
      [
        [13, -33],
        [6, -17],
        [5, 0],
        [6, 17],
        [13, 33],
      ],
      false,
    );
    let eyes = "";
    for (const side of [-1, 1]) {
      const gill = (dx: number): string =>
        this.shape(
          [
            [89, 73],
            [122, 61],
            [136, 43],
            [138, 23],
          ].map(([x, y]) => [x + dx, y * side]),
          false,
        );
      const eye = this.at(58, 48 * side);
      eyes +=
        stroke(gill(0), edge, 2, 0.85) +
        stroke(gill(-4), LIGHT, 2, 0.85) +
        dot(eye, 10.6, edge, 1) +
        dot(eye, 8.6, GOLD, 1) +
        dot(eye, 6.4, "#071629", 1) +
        dot([eye[0] - 2, eye[1] - 2.5], 2.2, "white", 1) +
        dot(this.at(26, 19 * side), 2.8, edge, 0.94);
    }
    return `<path d="${cheek}" fill="${LIGHT}" opacity="${fmt(pick(style, 0.42, 0.15))}"/>${eyes}${stroke(mouth, edge, 2, 0.68)}`;
  }

  private dorsal(fill: string, edge: string): string {
    const fin = this.shape(
      [
        [171, 0],
        [227, 17],
        [302, 19],
        [381, 11],
        [410, 2],
        [314, -3],
        [225, -4],
      ],
      true,
    );
    let rays = "";
    for (let i = 0; i < 10; i++) {
      const x = 181 + i * 18;
      const tip: Pt = [x + 41, 16 * Math.sin(((x - 132) * PI) / 270)];
      const ray = this.shape(
        [
          [x, 0],
          [x + 27, 8],
          tip,
        ],
        false,
      );
      rays += stroke(ray, LIGHT, 1.4, 0.81);
    }
    return `<path d="${fin}" fill="${fill}" stroke="${edge}" stroke-width="1.3" opacity=".91"/>${rays}`;
  }

  private barbels(): string {
    let out = "";
    for (const side of [-1, 1]) {
      const tip: Pt = [75, side * (71 + 5 * Math.cos(this.beat))];
      const path = this.shape(
        [
          [11, 27 * side],
          [16, 47 * side],
          [45, 66 * side],
          tip,
        ],
        false,
      );
      out += stroke(path, LIGHT, 2.3, 1);
    }
    return out;
  }

  private handles(): string {
    const outline = this.outline();
    let out = "";
    for (const i of [2, 6, 9, 12, 18, 21, 25]) {
      const p = outline[i];
      const tangent = handle(outline[i - 1], outline[i + 1]);
      const a = [p[0] - tangent[0], p[1] - tangent[1]];
      const b = [p[0] + tangent[0], p[1] + tangent[1]];
      out +=
        `<line x1="${fmt(a[0])}" y1="${fmt(a[1])}" x2="${fmt(b[0])}" y2="${fmt(b[1])}" stroke="#73eddd" stroke-width="1.8"/>` +
        dot(a, 4.5, "#73eddd", 1) +
        dot(b, 4.5, "#73eddd", 1) +
        `<rect x="${fmt(p[0] - 6)}" y="${fmt(p[1] - 6)}" width="12" height="12" fill="#16374c" stroke="#ffcc70" stroke-width="2"/>`;
    }
    return out;
  }

  private highlights(): string {
    let out = "";
    const offset = this.coat === "gold" ? PI : 0;
    for (let i = 0; i < 7; i++) {
      const phase = 4 * this.orbit - 0.43 * i + offset;
      const p = this.at(75 + 53 * i, -27);
      out += glint(p, 16 * Math.pow(Math.max(Math.cos(phase), 0), 27));
    }
    return out;
  }
}

function shadow(body: string): string {
  let out = "";
  for (let i = 5; i >= 1; i--) {
    out += `<use href="${body}" transform="translate(25 43)" fill="#001929" stroke="#041e30" stroke-width="${13 * i}" opacity=".115"/>`;
  }
  return out;
}

function glaze(body: string, shade: string): string {
  const coats: readonly (readonly [number, number])[] = [
    [86, 0.06],
    [46, 0.08],
    [23, 0.13],
    [9, 0.2],
  ];
  return coats.map(([width, opacity]) => `<use href="${body}" fill="none" stroke="${shade}" stroke-width="${width}" opacity="${opacity}"/>`).join("");
}
