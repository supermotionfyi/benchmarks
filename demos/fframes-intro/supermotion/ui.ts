import type { CanvasRenderingContext2D } from "nsh";

import { BEAT, FPS, GLITCH_CUTS, hash, prog, snap } from "./beat";

export const BG = "#0b0b0b";
export const BONE = "#ece8e1";
export const ORANGE = "#fb6a22";
export const EMBER = "#8a3712";
export const GREY = "#76726c";
export const DIM = "#2b2926";
export const PAPER = "#e8e4db";
export const INK = "#121110";

export const DISPLAY = "Archivo Black";
export const COND = "Anton";
export const MONO = "IBM Plex Mono";
export const SERIF = "Instrument Serif";

export type Anchor = "start" | "middle" | "end";

export type TextOpts = {
  family: string;
  size: number;
  weight?: number;
  italic?: boolean;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  spacing?: number;
  align?: Anchor;
  opacity?: number;
};

const widthCache = new Map<string, number>();

export function fontSpec(family: string, size: number, weight = 400, italic = false): string {
  const slant = italic ? "italic " : "";
  return `${slant}${weight} ${size}px "${family}"`;
}

export function measureRaw(
  cx: CanvasRenderingContext2D,
  family: string,
  size: number,
  weight: number,
  italic: boolean,
  text: string,
): number {
  const key = `${family}|${size}|${weight}|${italic ? 1 : 0}|${text}`;
  const cached = widthCache.get(key);
  if (cached !== undefined) return cached;
  cx.font = fontSpec(family, size, weight, italic);
  const w = cx.measureText(text).width;
  widthCache.set(key, w);
  return w;
}

export function drawText(
  cx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: TextOpts,
): void {
  if (!text) return;
  const opacity = opts.opacity ?? 1;
  if (opacity <= 0.001) return;
  const weight = opts.weight ?? 400;
  const italic = opts.italic ?? false;
  const spacing = opts.spacing ?? 0;
  const align = opts.align ?? "start";

  cx.save();
  if (opacity < 1) cx.globalAlpha *= opacity;
  cx.font = fontSpec(opts.family, opts.size, weight, italic);
  cx.textBaseline = "alphabetic";

  if (Math.abs(spacing) < 0.01) {
    cx.textAlign = align === "middle" ? "center" : align === "end" ? "right" : "left";
    if (opts.fill && opts.fill !== "none") {
      cx.fillStyle = opts.fill;
      cx.fillText(text, x, y);
    }
    if (opts.stroke && opts.stroke !== "none") {
      cx.strokeStyle = opts.stroke;
      cx.lineWidth = opts.strokeWidth ?? 1;
      cx.strokeText(text, x, y);
    }
    cx.restore();
    return;
  }

  const chars = Array.from(text);
  const advances = new Array<number>(chars.length);
  let total = 0;
  for (let i = 0; i < chars.length; i++) {
    const adv = measureRaw(cx, opts.family, opts.size, weight, italic, chars[i]);
    advances[i] = adv;
    total += adv;
  }
  total += spacing * Math.max(0, chars.length - 1);

  let cursor = align === "middle" ? x - total / 2 : align === "end" ? x - total : x;
  cx.textAlign = "left";
  if (opts.fill && opts.fill !== "none") cx.fillStyle = opts.fill;
  if (opts.stroke && opts.stroke !== "none") {
    cx.strokeStyle = opts.stroke;
    cx.lineWidth = opts.strokeWidth ?? 1;
  }

  for (let i = 0; i < chars.length; i++) {
    if (opts.fill && opts.fill !== "none") cx.fillText(chars[i], cursor, y);
    if (opts.stroke && opts.stroke !== "none") cx.strokeText(chars[i], cursor, y);
    cursor += advances[i] + spacing;
  }
  cx.restore();
}

export function drawCorners(
  cx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  arm: number,
  color: string,
  width: number,
): void {
  const x1 = x + arm;
  const x2 = x + w - arm;
  const x3 = x + w;
  const y1 = y + arm;
  const y2 = y + h - arm;
  const y3 = y + h;
  cx.save();
  cx.strokeStyle = color;
  cx.lineWidth = width;
  cx.beginPath();
  cx.moveTo(x, y1);
  cx.lineTo(x, y);
  cx.lineTo(x1, y);
  cx.moveTo(x2, y);
  cx.lineTo(x3, y);
  cx.lineTo(x3, y1);
  cx.moveTo(x3, y2);
  cx.lineTo(x3, y3);
  cx.lineTo(x2, y3);
  cx.moveTo(x1, y3);
  cx.lineTo(x, y3);
  cx.lineTo(x, y2);
  cx.stroke();
  cx.restore();
}

export function drawLabel(
  cx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
  size: number,
  align: Anchor,
  opacity = 1,
): void {
  drawText(cx, text, x, y, {
    family: MONO,
    weight: 500,
    size,
    spacing: 2.5,
    fill: color,
    align,
    opacity,
  });
}

export function drawCallout(
  cx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  lx: number,
  ly: number,
  text: string,
  color: string,
  progress: number,
): void {
  if (progress <= 0) return;
  const p = progress > 1 ? 1 : progress;
  const mx = lx;
  const my = ty;
  const l1 = Math.abs(mx - tx) + 0.01;
  const l2 = Math.abs(ly - my) + 0.01;
  const total = l1 + l2;
  const drawn = total * p;
  const align: Anchor = lx >= tx ? "start" : "end";
  const textX = lx >= tx ? lx + 10 : lx - 10;
  const textOpacity = Math.max(0, Math.min(1, (p - 0.6) / 0.4));

  cx.save();
  cx.globalAlpha *= Math.min(p, 1);
  cx.fillStyle = color;
  cx.beginPath();
  cx.arc(tx, ty, 5, 0, Math.PI * 2);
  cx.fill();
  cx.restore();

  cx.save();
  cx.globalAlpha *= p * 0.6;
  cx.strokeStyle = color;
  cx.lineWidth = 1.5;
  cx.beginPath();
  cx.arc(tx, ty, 12, 0, Math.PI * 2);
  cx.stroke();
  cx.restore();

  cx.save();
  cx.strokeStyle = color;
  cx.lineWidth = 1.5;
  cx.setLineDash([drawn, total]);
  cx.beginPath();
  cx.moveTo(tx, ty);
  cx.lineTo(mx, my);
  cx.lineTo(mx, ly);
  cx.stroke();
  cx.restore();

  if (textOpacity > 0.001) {
    drawText(cx, text, textX, ly + 6, {
      family: MONO,
      weight: 500,
      size: 20,
      spacing: 2,
      fill: color,
      align,
      opacity: textOpacity,
    });
  }
}

export function drawRoundRectPath(
  cx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  cx.beginPath();
  cx.moveTo(x + rad, y);
  cx.lineTo(x + w - rad, y);
  cx.arcTo(x + w, y, x + w, y + rad, rad);
  cx.lineTo(x + w, y + h - rad);
  cx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  cx.lineTo(x + rad, y + h);
  cx.arcTo(x, y + h, x, y + h - rad, rad);
  cx.lineTo(x, y + rad);
  cx.arcTo(x, y, x + rad, y, rad);
  cx.closePath();
}

export function timecode(seconds: number): string {
  const totalFrames = Math.floor(Math.max(0, seconds * 60));
  const ff = totalFrames % 60;
  const s = Math.floor(totalFrames / 60) % 60;
  const m = Math.floor(totalFrames / 3600);
  const pad2 = (n: number) => String(n).padStart(2, "0");
  return `00:${pad2(m)}:${pad2(s)}:${pad2(ff)}`;
}

export function thousands(n: number): string {
  const s = String(Math.round(n));
  let out = "";
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ",";
    out += s[i];
  }
  return out;
}

export type SlamConfig = {
  x: number;
  y: number;
  text: string;
  family: string;
  size: number;
  fill: string;
  spacing?: number;
  align?: Anchor;
  italic?: boolean;
};

const SLAM_TRAIL: readonly (readonly [number, string, number])[] = [
  [0.16, EMBER, 0.35],
  [0.1, "#c4531c", 0.5],
  [0.05, ORANGE, 0.65],
];

export function drawSlam(
  cx: CanvasRenderingContext2D,
  cfg: SlamConfig,
  since: number,
  dx: number,
  dy: number,
): void {
  if (since < 0) return;
  const spacing = cfg.spacing ?? (cfg.italic ? 0 : -cfg.size * 0.035);
  const align = cfg.align ?? "start";
  const italic = cfg.italic ?? false;
  const offset = (t: number): readonly [number, number] => {
    const s = snap(Math.max(0, t));
    return [(1 - s) * dx, (1 - s) * dy];
  };
  const [cx0, cy0] = offset(since);
  for (let i = 0; i < SLAM_TRAIL.length; i++) {
    const [lag, color, o] = SLAM_TRAIL[i];
    const [ox, oy] = offset(since - lag);
    const moving = Math.hypot(ox - cx0, oy - cy0);
    if (moving > 2 && since > lag * 0.5) {
      drawText(cx, cfg.text, cfg.x + ox, cfg.y + oy, {
        family: cfg.family,
        size: cfg.size,
        fill: color,
        spacing,
        align,
        italic,
        opacity: o * Math.min(1, moving / 40),
      });
    }
  }
  drawText(cx, cfg.text, cfg.x + cx0, cfg.y + cy0, {
    family: cfg.family,
    size: cfg.size,
    fill: cfg.fill,
    spacing,
    align,
    italic,
    opacity: prog(since, 0, 0.06),
  });
}

export function drawLetters(
  cx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  family: string,
  size: number,
  weight: number,
  fill: string,
  tracking: number,
  fn: (i: number) => readonly [number, number, number, number],
): void {
  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i++) {
    const prefix = chars.slice(0, i).join("");
    const px = (prefix.length > 0 ? measureRaw(cx, family, size, weight, false, prefix) : 0) + tracking * i;
    const [dx, dy, o, s] = fn(i);
    if (o <= 0.001) continue;
    const cw = measureRaw(cx, family, size, weight, false, chars[i]);
    const cxPos = x + px + cw / 2;
    const sc = Math.max(0.001, s);
    cx.save();
    cx.translate(cxPos + dx, y + dy);
    cx.scale(sc, sc);
    cx.translate(-cw / 2, 0);
    drawText(cx, chars[i], 0, 0, { family, size, weight, fill, opacity: o });
    cx.restore();
  }
}

export function glitchCutFrame(b: number): number | null {
  for (let i = 0; i < GLITCH_CUTS.length; i++) {
    const f = (b - GLITCH_CUTS[i]) * BEAT * FPS;
    if (f >= 0 && f < 3) return f;
  }
  return null;
}

export function withGlitchBands(
  cx: CanvasRenderingContext2D,
  b: number,
  drawFn: () => void,
): void {
  const f = glitchCutFrame(b);
  if (f === null) {
    drawFn();
    return;
  }
  for (let i = 0; i < 6; i++) {
    const y = i * 180;
    const dx = (hash(i * 13 + Math.floor(f) * 7) - 0.5) * 140 * (1 - f / 3);
    cx.save();
    cx.beginPath();
    cx.rect(0, y, 1920, 180);
    cx.clip();
    cx.translate(dx, 0);
    drawFn();
    cx.restore();
  }
}
