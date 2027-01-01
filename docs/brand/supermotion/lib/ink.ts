import { shade, type Figure, type P } from "./rig";

export type Look = "pencil" | "blueprint" | "paper";
type Ink = { rim: number; crease: number; facet: number; jitter: number };
const INKS: Record<Look, Ink> = {
  pencil: { rim: 3.6, crease: 0, facet: 1.1, jitter: 3 },
  blueprint: { rim: 3.4, crease: 0, facet: 1.2, jitter: 0 },
  paper: { rim: 1.8, crease: 1.2, facet: 0, jitter: 0 },
};
const PLAIN = ["torso", "head", "tail"];
const FAR = 0.22;
const GROUP = { blade: 0, body: 64, dark: 128 } as const;
type Paint = { tone: number; group: number; ink: number };

export interface Pen {
  fill: (points: P[], paint: Paint) => void;
  stroke: (points: P[], width: number, paint: Paint, closed?: boolean) => void;
}
const shake = (p: P, i: number, id: number, by: number): P => [p[0] + Math.sin(i * 7.7 + id * 3.1) * by, p[1] + Math.cos(i * 5.3 + id * 9.7) * by];
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export function drawFigure(pen: Pen, fig: Figure, look: Look, k: number) {
  const ink = INKS[look];
  for (const p of fig.pieces) {
    const group = p.mat === "dark" ? GROUP.dark : p.mat === "body" ? GROUP.body : GROUP.blade;
    const line = { tone: 0.5, group, ink: 1 };
    for (const f of p.facets) {
      const lit = clamp(shade(f) - (p.far && p.mat === "body" ? FAR : 0));
      const tone = p.mat === "eye" ? 1 : p.mat === "dark" ? 0 : lit;
      pen.fill(f.pts, { tone, group, ink: 0 });
      if (ink.facet && p.mat !== "dark") pen.stroke(f.pts, ink.facet * k, { tone, group, ink: 0.5 });
      if (ink.crease && p.mat !== "dark" && p.mat !== "eye" && !PLAIN.includes(p.part) && f.pts[0]) pen.stroke([p.apex, f.pts[0]], ink.crease * k, line, false);
    }
    if (ink.rim) {
      pen.stroke(p.outline, ink.rim * k * (p.far ? 0.75 : 1), line);
      if (ink.jitter) pen.stroke(p.outline.map((q, i) => shake(q, i, p.id, ink.jitter * k)), 1.5 * k, { tone: 0.5, group, ink: 0.7 });
    }
  }
}

const byte = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0");
const code = (p: Paint) => "#" + byte(p.tone * 255) + byte(p.group) + byte(p.ink * 255);
const list = (pts: P[]) => pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");

export function svgPen(): Pen & { art: () => string } {
  let out = "";
  return {
    fill: (pts, paint) => { out += '<polygon points="' + list(pts) + '" fill="' + code(paint) + '"/>'; },
    stroke: (pts, width, paint, closed = true) => {
      out += "<" + (closed ? "polygon" : "polyline") + ' points="' + list(pts) + '" fill="none" stroke="' + code(paint) + '" stroke-width="' + width.toFixed(1) + '" stroke-linejoin="round" stroke-linecap="round"/>';
    },
    art: () => out,
  };
}
