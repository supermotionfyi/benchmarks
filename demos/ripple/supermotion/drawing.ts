type Pt = [number, number];
type Style = "paint" | "ink";

export const TAU = Math.PI * 2;
export const CENTER: Pt = [540, 675];
export const GOLD = "#ffc873";
export const LIGHT = "#fff6ce";

const LEAF_TAIL: [Pt, Pt] = [
  [42, -3],
  [8, 0],
];
const PETAL_PATH = "M-24 0C-10 -3 9 -22 24 -7L20 -2L26 0C12 20 -13 13 -24 0";

export function fmt(value: number): string {
  const rounded = Math.round(value * 10000) / 10000;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

export function pair(p: Pt): string {
  return `${fmt(p[0])} ${fmt(p[1])}`;
}

export function noise(seed: number): number {
  const value = Math.sin(seed * 73.198 + 3) * 78915.423;
  return (value % 1 + 1) % 1;
}

export function smoothstep(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

export function pick<T>(style: Style, paint: T, ink: T): T {
  return style === "paint" ? paint : ink;
}

export function place(p: Pt, degrees: number, scale: number | readonly [number, number]): string {
  const [sx, sy] = typeof scale === "number" ? [scale, scale] : scale;
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return `matrix(${fmt(cos * sx)} ${fmt(sin * sx)} ${fmt(-sin * sy)} ${fmt(cos * sy)} ${fmt(p[0])} ${fmt(p[1])})`;
}

export function add(a: Pt, b: Pt): Pt {
  return [a[0] + b[0], a[1] + b[1]];
}

export function sub(a: Pt, b: Pt): Pt {
  return [a[0] - b[0], a[1] - b[1]];
}

export function mul(a: Pt, k: number): Pt {
  return [a[0] * k, a[1] * k];
}

export function len(a: Pt): number {
  return Math.hypot(a[0], a[1]);
}

export function turn90(a: Pt): Pt {
  return [-a[1], a[0]];
}

export function fromAngle(angle: number): Pt {
  return [Math.cos(angle), Math.sin(angle)];
}

export function handle(prev: Pt, next: Pt): Pt {
  return [(next[0] - prev[0]) / 6, (next[1] - prev[1]) / 6];
}

export class Path {
  private readonly parts: string[] = [];

  moveTo(p: Pt): this {
    this.parts.push(`M${pair(p)}`);
    return this;
  }

  lineTo(p: Pt): this {
    this.parts.push(`L${pair(p)}`);
    return this;
  }

  quadTo(c: Pt, p: Pt): this {
    this.parts.push(`Q${pair(c)} ${pair(p)}`);
    return this;
  }

  curveTo(c1: Pt, c2: Pt, p: Pt): this {
    this.parts.push(`C${pair(c1)} ${pair(c2)} ${pair(p)}`);
    return this;
  }

  closePath(): this {
    this.parts.push("Z");
    return this;
  }

  extend(d: string): this {
    this.parts.push(d);
    return this;
  }

  toString(): string {
    return this.parts.join("");
  }
}

export function spline(knots: readonly Pt[], closed: boolean): string {
  const n = knots.length;
  const knot = (i: number): Pt => knots[closed ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i))];
  const segments = closed ? n : n - 1;
  const path = new Path().moveTo(knots[0]);
  for (let i = 0; i < segments; i++) {
    const a = knot(i);
    const b = knot(i + 1);
    const out = handle(knot(i - 1), b);
    const inn = handle(a, knot(i + 2));
    path.curveTo([a[0] + out[0], a[1] + out[1]], [b[0] - inn[0], b[1] - inn[1]], b);
  }
  if (closed) path.closePath();
  return path.toString();
}

export function stroke(d: string, color: string, width: number, opacity: number): string {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${fmt(width)}" opacity="${fmt(opacity)}"/>`;
}

export function dot(p: Pt, radius: number, color: string, opacity: number): string {
  return `<circle cx="${fmt(p[0])}" cy="${fmt(p[1])}" r="${fmt(radius)}" fill="${color}" opacity="${fmt(opacity)}"/>`;
}

export function ring(p: Pt, radius: number, color: string, width: number, opacity: number): string {
  if (radius <= 0) return "";
  return `<circle cx="${fmt(p[0])}" cy="${fmt(p[1])}" r="${fmt(radius)}" fill="none" stroke="${color}" stroke-width="${fmt(width)}" opacity="${fmt(opacity)}"/>`;
}

export function glint(p: Pt, size: number): string {
  if (size < 0.9) return "";
  return (
    `<g transform="${place(p, 0, size)}">` +
    '<circle r="2.3" fill="url(#spark)" opacity=".75"/>' +
    '<path fill="#fffadc" d="M0 -1.35Q.05 -.07 .91 0Q.07 .07 0 1.35Q-.06 .07 -.91 0Q-.06 -.08 0 -1.35"/>' +
    "</g>"
  );
}

export function gradients(): string {
  return (
    '<linearGradient id="scarlet" x2=".3" y2="1">' +
    '<stop stop-color="#ff862e"/><stop offset=".55" stop-color="#fa3822"/><stop offset="1" stop-color="#bf132a"/></linearGradient>' +
    '<linearGradient id="sumi" x2=".3" y2="1">' +
    '<stop stop-color="#324c5a"/><stop offset=".55" stop-color="#192332"/><stop offset="1" stop-color="#090c1b"/></linearGradient>' +
    '<linearGradient id="bloom" x2=".3" y2="1">' +
    '<stop stop-color="#fff4c6"/><stop offset=".55" stop-color="#ffadb4"/><stop offset="1" stop-color="#f54c72"/></linearGradient>' +
    '<linearGradient id="pad" x2=".3" y2="1">' +
    '<stop stop-color="#75be88"/><stop offset=".55" stop-color="#1c8574"/><stop offset="1" stop-color="#003943"/></linearGradient>' +
    '<linearGradient id="silk" x2=".3" y2="1">' +
    '<stop stop-color="#fffadb"/><stop offset=".55" stop-color="#d7ffed" stop-opacity=".36"/>' +
    '<stop offset="1" stop-color="#ffae83" stop-opacity=".77"/></linearGradient>' +
    '<linearGradient id="amber" x2=".3" y2="1">' +
    '<stop stop-color="#fff5b9"/><stop offset=".55" stop-color="#ffb44c" stop-opacity=".36"/>' +
    '<stop offset="1" stop-color="#ff6d43" stop-opacity=".77"/></linearGradient>' +
    '<radialGradient id="jade" cx=".36" cy=".32" r=".74">' +
    '<stop stop-color="#1ccbad" stop-opacity=".71"/><stop offset=".58" stop-color="#005269" stop-opacity=".65"/>' +
    '<stop offset="1" stop-color="#03192c" stop-opacity=".94"/></radialGradient>' +
    '<radialGradient id="night" r=".72">' +
    '<stop stop-color="#123c51"/><stop offset="1" stop-color="#040c24"/></radialGradient>' +
    '<radialGradient id="spark">' +
    '<stop stop-color="#ffd583" stop-opacity=".65"/><stop offset="1" stop-color="#ffcc74" stop-opacity="0"/></radialGradient>'
  );
}

export function plants(): string {
  const edge = (angle: number): Pt => {
    const radius = 98 + 3 * Math.sin(13 * angle) + 2 * Math.cos(31 * angle);
    return mul(fromAngle(angle), radius);
  };
  const knots: Pt[] = [];
  for (let i = 0; i < 121; i++) knots.push(edge(0.1 + (i * (TAU - 0.23)) / 120));
  const leaf = new Path().extend(spline(knots, false)).quadTo(LEAF_TAIL[0], LEAF_TAIL[1]).closePath();
  const veins = new Path();
  for (let i = 0; i < 18; i++) {
    const angle = 0.25 + i * 0.34;
    const tip = edge(angle);
    const across = turn90(tip);
    const bend = (along: number, side: number): Pt => [tip[0] * along + across[0] * side, tip[1] * along + across[1] * side];
    veins.moveTo([0, 0]).quadTo(bend(0.6, 0.11), tip).moveTo(bend(0.55, 0.055)).quadTo(bend(0.69, 0.17), edge(angle + 0.13));
  }
  return `<path id="leaf" d="${leaf}"/><path id="veins" d="${veins}"/><path id="petal" d="${PETAL_PATH}"/>`;
}

export function petal(p: Pt, turn: number, scale: number, style: Style): string {
  return (
    `<g transform="${place(p, turn, scale)}">` +
    '<use href="#petal" transform="translate(3 7)" fill="#00152f" opacity=".36"/>' +
    `<use href="#petal" fill="${pick(style, "url(#bloom)", "#c88347")}" stroke="#fff6ce" stroke-width="1.35"/>` +
    '<path d="M-23 0Q-3 11 19 -2Q-4 4 -23 0" fill="#fff6ce" opacity=".5"/></g>'
  );
}
