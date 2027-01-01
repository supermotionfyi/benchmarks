import {
  CENTER,
  GOLD,
  LIGHT,
  Path,
  type Pt,
  type Style,
  dot,
  fmt,
  fromAngle,
  glint,
  gradients,
  mul,
  noise,
  petal,
  pick,
  place,
  plants,
  ring,
  smoothstep,
  spline,
  stroke,
} from "./drawing";
import { Koi } from "./koi";

const TAU = Math.PI * 2;
const SECONDS = 12;
const REVEAL_SECONDS = 1.3;
const TO_INK = { at: 3.65, center: [513, 600] as Pt };
const TO_PAINT = { at: 7.9, center: [615, 746] as Pt };
const BANDS = [112, 184, 206, 291, 331, 520];
const RIPPLE_ROWS: readonly (readonly [number, number, number])[] = [
  [345, 7, 4.3],
  [435, 9, 6.7],
];
const SMALL_RIPPLES: readonly Pt[] = [
  [128, 386],
  [960, 920],
  [369, 1191],
  [734, 144],
];
const PADS: readonly (readonly [number, number, number, number])[] = [
  [1050, 146, 186, 149],
  [860, 25, 123, 74],
  [1106, 354, 82, 160],
  [107, 1298, 171, -39],
  [-40, 1102, 105, -12],
  [290, 1363, 88, 158],
  [702, -24, 65, 34],
];
const DEW: readonly (readonly [Pt, number])[] = [
  [[-28, 18], 5.1],
  [[-40, 24], 2.3],
  [[17, -39], 3],
];
const FLOWER_PETAL = "M0 0C-44 -36 -18 -65 0 -100C17 -77 42 -31 0 0";
const FLOWER_VEIN = "M0 -1Q-13 -37 -1 -91Q-29 -48 0 -1";
const SEAL_PATH = "M30 13Q20 10 19 25L16 50 M48 13Q38 10 37 25L34 50 M11 28H45";

function water(angle: number): string {
  const transform = place(CENTER, -10 + 4 * Math.sin(angle), [3.4 + 0.11 * Math.cos(angle), 2.44 + 0.09 * Math.sin(2 * angle)]);
  const wave = (x: number, y: number): Pt => [
    x + 5 * Math.cos(y * 0.025 + 2 * angle),
    y + 7 * Math.sin(2 * angle + x * 0.019 + y * 0.012) + 4 * Math.cos(x * 0.035 - 3 * angle + y * 0.018),
  ];
  let streaks = "";
  for (let i = 0; i < 90; i++) {
    const x = 620 * noise(i + 30) - 200 + 10 * Math.sin(2 * angle + i);
    const band = BANDS[i % BANDS.length];
    const y = band + 43 * (noise(i + 59) - 0.5);
    const length = 50 + 230 * noise(i + 9);
    const width = 3 + 24 * noise(i + 100);
    const path = new Path()
      .moveTo(wave(x, y))
      .curveTo(wave(x + length * 0.3, y - width), wave(x + length * 0.7, y - width * 0.8), wave(x + length, y))
      .lineTo(wave(x + length * 0.9, y + width * 0.4))
      .quadTo(wave(x + length * 0.4, y + width * 0.2), wave(x, y));
    const color = noise(i + 44) > 0.73 ? "#052747" : "#defbff";
    const opacity = (0.2 + 0.62 * noise(i)) * (1 - y / 820);
    streaks += `<path d="${path}" fill="${color}" opacity="${fmt(opacity)}"/>`;
  }
  const ripples = new Path();
  for (const [y, count, spacing] of RIPPLE_ROWS) {
    for (let i = 0; i < count; i++) {
      const knots: Pt[] = [];
      for (let j = 0; j < 18; j++) {
        const x = j * 32;
        knots.push(wave(x, y + i * spacing + 5 * Math.cos(x * 0.035)));
      }
      ripples.extend(spline(knots, false));
    }
  }
  return (
    `<g transform="${transform}"><g transform="translate(-256 -384)">` +
    '<linearGradient id="depth" x2="0" y2="1">' +
    '<stop stop-color="#93b5c5"/><stop offset=".28" stop-color="#303f59"/>' +
    '<stop offset=".50" stop-color="#153539"/><stop offset="1" stop-color="#021828"/>' +
    '</linearGradient><rect width="512" height="768" fill="url(#depth)"/>' +
    streaks +
    stroke(ripples.toString(), "#8ae9f7", 2.5, 0.42) +
    `</g></g><rect x="-70" y="-75" width="1220" height="1500" fill="url(#jade)"/>`
  );
}

const GRID = (() => {
  const lines = new Path();
  for (let i = -15; i <= 15; i++) {
    const step = i * 58;
    lines.moveTo([CENTER[0] + step, -50]).lineTo([CENTER[0] + step, 1450]).moveTo([-50, CENTER[1] + step]).lineTo([1150, CENTER[1] + step]);
  }
  const ticks = new Path();
  for (let i = 0; i < 96; i++) {
    const radial = fromAngle((i * TAU) / 96);
    const reach = i % 8 === 0 ? 420 : 433;
    ticks.moveTo([CENTER[0] + radial[0] * 438, CENTER[1] + radial[1] * 438]).lineTo([CENTER[0] + radial[0] * reach, CENTER[1] + radial[1] * reach]);
  }
  const circles = [149, 305, 437, 443].map((r) => ring(CENTER, r, GOLD, 1.4, 0.35)).join("");
  return (
    '<rect x="-70" y="-75" width="1220" height="1500" fill="url(#night)"/>' +
    stroke(lines.toString(), "#92dee2", 1, 0.12) +
    circles +
    stroke(ticks.toString(), LIGHT, 1.5, 0.65)
  );
})();

function sparkles(angle: number): string {
  let out = "";
  for (let i = 0; i < 188; i++) {
    const p: Pt = [noise(i) * 1110 + 8 * Math.sin(angle + noise(i + 19) * 6), noise(i + 428) * 1420 + 6 * Math.cos(2 * angle + i)];
    const pulse = 0.5 + 0.5 * Math.cos(3 * angle + i);
    const radius = 0.95 + 3.2 * Math.pow(noise(i + 830), 3);
    out += dot(p, radius, i % 2 === 0 ? LIGHT : "#9afffa", 0.34 + pulse * 0.46);
    if (i % 6 === 0) out += glint(p, 12 * Math.pow(pulse, 15));
  }
  return out;
}

function reflections(angle: number): string {
  let out = "";
  for (let i = 0; i < 125; i++) {
    const y = noise(i + 82) * 1090;
    const x = 960 - y * 0.53 + (noise(i + 94) - 0.5) * 530 + 23 * Math.sin(angle + i);
    const pulse = Math.pow(0.5 + 0.5 * Math.cos(4 * angle + i), 4);
    const length = 6 + noise(i + 347) * 65 * pulse;
    out += `<path transform="translate(${fmt(x)} ${fmt(y)}) scale(${fmt(length)} 1)" d="M0 0Q.5 -2 1 -9Q.55 3 0 0" fill="${LIGHT}" opacity="${fmt(pulse * 0.58)}"/>`;
    if (i % 6 === 0) out += glint([x, y], 18 * pulse * pulse);
  }
  return out;
}

function smallRipples(time: number): string {
  let out = "";
  SMALL_RIPPLES.forEach((p, i) => {
    const age = ((time / 4 + i * 0.23) % 1 + 1) % 1;
    for (const t of [age, age - 0.1]) {
      if (t > 0) {
        const opacity = 0.57 * smoothstep(t / 0.1) * Math.pow(1 - age, 2);
        out += ring(p, 8 + 108 * t, LIGHT, 1.7, opacity);
      }
    }
  });
  return out;
}

function dew(p: Pt, radius: number): string {
  return (
    dot(p, radius * 1.12, "#002736", 0.74) +
    dot([p[0], p[1] - 1], radius, "url(#silk)", 0.55) +
    dot([p[0] - 1, p[1] - 2], radius * 0.38, "white", 1)
  );
}

function flower(center: Pt, radius: number, angle: number, style: Style): string {
  const p: Pt = [center[0] + 7 * Math.sin(angle), center[1] + 8 * Math.cos(angle)];
  let petals = "";
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) {
      const turn = i * 40 + row * 21 + noise(i) * 6;
      const scale = (radius / 100) * (1.06 - 0.25 * row - noise(i + 2) * 0.11 + 0.055 * Math.cos(2 * angle + row));
      petals +=
        `<g transform="${place([0, 0], turn, scale)}">` +
        `<path d="${FLOWER_PETAL}" fill="${pick(style, "url(#bloom)", "#133046")}" stroke="${pick(style, "#ffefd9", GOLD)}" stroke-width="1.8"/>` +
        `<path d="${FLOWER_VEIN}" fill="#fff6ce" opacity=".32"/></g>`;
    }
  }
  let pollen = "";
  for (let i = 0; i < 48; i++) {
    const offset = mul(fromAngle(i * 2.4), radius * Math.sqrt(i) * 0.03);
    pollen += dot(offset, 2.4, LIGHT, 0.92);
  }
  return (
    `<g transform="${place(p, 5 * Math.sin(angle), 1)}">` +
    dot([9, 15], radius * 0.8, "#021929", 0.44) +
    petals +
    dot([0, 0], radius * 0.19, "#f69c20", 1) +
    pollen +
    "</g>"
  );
}

function lilies(angle: number, style: Style): string {
  let leaves = "";
  for (const [x, y, radius, rotation] of PADS) {
    const phase = angle + rotation;
    const p: Pt = [x + 5 * Math.cos(phase), y + 7 * Math.sin(phase)];
    const shadow = style === "paint" ? '<use href="#leaf" transform="translate(12 11)" fill="#00182e" stroke="#00182e" stroke-width="7" opacity=".56"/>' : "";
    leaves +=
      `<g transform="${place(p, rotation + 6 * Math.sin(phase), radius / 100)}">` +
      shadow +
      `<use href="#leaf" fill="${pick(style, "url(#pad)", "#0e3045")}" stroke="${pick(style, "#a6ecbd", GOLD)}" stroke-width="1.1"/>` +
      `<use href="#veins" fill="none" stroke="${LIGHT}" stroke-width=".65" opacity=".32"/>` +
      DEW.map(([at, size]) => dew(at, size)).join("") +
      "</g>";
  }
  return leaves + flower([925, 164], 122, angle, style) + flower([67, 1207], 81, -angle, style);
}

function driftingPetals(angle: number, style: Style): string {
  let out = "";
  for (let i = 0; i < 14; i++) {
    const phase = angle + noise(i) * TAU;
    const x = noise(i + 39) * 1050 + 32 * Math.cos(phase);
    const y = noise(i + 181) * 1325 + 18 * Math.sin(phase);
    const turn = 45 * Math.cos(phase) + noise(i) * 360;
    out += petal([x, y], turn, 0.35 + noise(i + 477) * 0.5, style);
  }
  return out;
}

function pond(time: number, angle: number, koi: readonly [Koi, Koi], style: Style): string {
  const zoom = 1.05 + 0.065 * Math.sin(angle - 0.25) + 0.23 * smoothstep((time - 3.58) / 2.7) * smoothstep((9.7 - time) / 2.1);
  const camera = place([CENTER[0] - CENTER[0] * zoom, CENTER[1] - CENTER[1] * zoom], 0, zoom);
  return (
    `<g transform="${camera}">` +
    (style === "paint" ? water(angle) : GRID) +
    sparkles(angle) +
    koi[0].draw(style) +
    koi[1].draw(style) +
    (style === "paint" ? reflections(angle) : "") +
    lilies(angle, style) +
    smallRipples(time) +
    driftingPetals(angle, style) +
    "</g>"
  );
}

function reveal(age: number, center: Pt, outside: string, inside: string): string {
  const radius = 1070 * (1 - Math.pow(1 - age / REVEAL_SECONDS, 2));
  let spray = "";
  for (let i = 0; i < 186; i++) {
    const angle = noise(i + 73) * TAU;
    const distance = radius * (0.98 + 0.15 * (noise(i + 962) - 0.5));
    const p: Pt = [center[0] + Math.cos(angle) * distance, center[1] + Math.sin(angle) * distance];
    spray += dot(p, 3.6 * noise(i + 32), GOLD, 0.78);
    if (i % 13 === 0) spray += glint(p, 17 * Math.sin(age * 9 + angle));
  }
  return (
    outside +
    `<clipPath id="tide"><circle cx="${fmt(center[0])}" cy="${fmt(center[1])}" r="${fmt(radius)}"/></clipPath>` +
    `<g clip-path="url(#tide)">${inside}</g>` +
    ring(center, radius, GOLD, 38, 0.16) +
    ring(center, radius, LIGHT, 3, 0.99) +
    ring(center, radius - 9, LIGHT, 1.6, 0.63) +
    ring(center, radius - 37, GOLD, 1.6, 0.6) +
    spray
  );
}

function splash(time: number, at: number, center: Pt, style: Style): string {
  const age = time - at;
  if (!(age >= -1.48 && age < 3.45)) return "";
  const height = Math.max(-age / 1.48, 0);
  const drift = Math.max(age, 0);
  const direction = style === "paint" ? 1 : -1;
  const sway = 163 * Math.sin(height * 8) * Math.sqrt(height);
  const p: Pt = [center[0] + direction * (height * 380 + sway + drift * 29), center[1] - (center[1] + 160) * height + drift * 13];
  const rotation = direction * (height * 360 + drift * 23) + 32;
  const opacity = 0.53 * smoothstep((2.55 - age) / 2.4);
  let rings = "";
  for (let i = 0; i < 4; i++) {
    const t = age - 0.18 * i;
    if (t > 0 && opacity > 0) rings += ring(center, Math.sqrt(t) * 134, LIGHT, 2.2, opacity);
  }
  return rings + `<g opacity="${fmt(smoothstep((3.45 - age) / 1.2))}">${petal(p, rotation, 1.1 + 3.1 * height * height, style)}${glint(center, 66 * Math.exp(-Math.abs(age) * 10))}</g>`;
}

export function pondFrame(time: number): string {
  const angle = (TAU * time) / SECONDS;
  const koi: [Koi, Koi] = [new Koi("gold", angle), new Koi("red", angle)];
  const toPaint = time < TO_PAINT.at;
  const drop = toPaint ? TO_INK : TO_PAINT;
  const before = toPaint ? "paint" : "ink";
  const after = toPaint ? "ink" : "paint";
  const age = time - drop.at;
  const view =
    age <= 0
      ? pond(time, angle, koi, before)
      : age >= REVEAL_SECONDS
        ? pond(time, angle, koi, after)
        : reveal(age, drop.center, pond(time, angle, koi, before), pond(time, angle, koi, after));
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350" width="1080" height="1350" stroke-linecap="round" stroke-linejoin="round">' +
    `<defs>${gradients()}${plants()}${koi[0].clip()}${koi[1].clip()}</defs>` +
    view +
    splash(time, TO_INK.at, TO_INK.center, "paint") +
    splash(time, TO_PAINT.at, TO_PAINT.center, "ink") +
    '<g transform="translate(979 1230) rotate(-3)" opacity=".96">' +
    '<rect width="58" height="64" rx="6" fill="#bc3529" stroke="#ffda97" stroke-width="2"/>' +
    `<path fill="none" stroke="#fff0c9" stroke-width="5" d="${SEAL_PATH}"/></g>` +
    "</svg>"
  );
}

export function frameTime(frame: number): number {
  return Math.fround(frame / 48);
}
