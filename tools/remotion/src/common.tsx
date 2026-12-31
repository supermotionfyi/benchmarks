import React from 'react';

export const WIDTH = 1920;
export const HEIGHT = 1080;

export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => 1 - Math.pow(1 - clamp(x), 3);

type RGB = [number, number, number];

const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

// Mix on gamma-encoded sRGB channels, as the scene files require.
export const mix = (a: string, b: string, t: number): string => {
  const A = hex(a);
  const B = hex(b);
  const c = A.map((v, i) => v + (B[i] - v) * t);
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
};

// Inter 4.0: unitsPerEm 2048, ascent 1984, descent 494 (hhea, typo and Windows
// metrics all agree), so a line box of exactly ascent + descent puts the
// baseline that fraction below its top.
export const INTER_ASCENT = 1984 / 2048;
export const INTER_DESCENT = 494 / 2048;

type BaselineTextProps = {
  size: number;
  weight: 400 | 600 | 700;
  color: string;
  baseline: number;
  // Left edge of the alignment box.
  x: number;
  // Width of the alignment box, used for centring and right alignment.
  width: number;
  align: 'left' | 'center' | 'right';
  opacity?: number;
  children: React.ReactNode;
};

// A line of Inter whose baseline sits at `baseline` px, positioned by its
// advance width: the box spans [x, x + width] and `align` places the text in it.
export const BaselineText: React.FC<BaselineTextProps> = ({
  size,
  weight,
  color,
  baseline,
  x,
  width,
  align,
  opacity = 1,
  children,
}) => {
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        width,
        top: baseline - size * INTER_ASCENT,
        fontSize: size,
        lineHeight: `${size * (INTER_ASCENT + INTER_DESCENT)}px`,
        fontFamily: 'Inter',
        fontWeight: weight,
        color,
        textAlign: align,
        whiteSpace: 'pre',
        opacity,
        fontKerning: 'normal',
        letterSpacing: 0,
        fontFeatureSettings: 'normal',
        fontVariantLigatures: 'none',
        fontVariantNumeric: 'normal',
      }}
    >
      {children}
    </div>
  );
};
