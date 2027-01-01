import type { AudioData } from "supermotion";

export const BANDS = 64;
export const BINS = 16;
const LOW_HZ = 40;
const HIGH_HZ = 11025;
const SMOOTH_FRAMES = 2;
const LEAK = 0.45;
const BIN_HZ = HIGH_HZ / BINS;

const BAND_BINS: number[] = [];
for (let band = 0; band < BANDS; band++) {
  const centre = LOW_HZ * Math.pow(HIGH_HZ / LOW_HZ, (band + 0.5) / BANDS);
  BAND_BINS.push(Math.min(BINS - 1, Math.floor(centre / BIN_HZ)));
}

export function averagedLevels(data: () => AudioData, frame: number): number[] {
  const span = SMOOTH_FRAMES * 2;
  const count = frame < span + 1 ? 1 : span;
  const first = frame < span + 1 ? frame : frame - SMOOTH_FRAMES;
  const levels = new Array<number>(BANDS).fill(0);
  for (let at = first; at < first + count; at++) {
    const bands = data().at(at).bands;
    for (let band = 0; band < BANDS; band++) levels[band] += bands[band] / count;
  }
  return levels;
}

export function spectrumBins(levels: number[]): number[] {
  const bins = new Array<number>(BINS).fill(0);
  for (let band = 0; band < BANDS; band++) {
    const bin = BAND_BINS[band];
    if (levels[band] > bins[bin]) bins[bin] = levels[band];
  }
  return bins;
}

export function spreadLeak(bins: number[]): number[] {
  const spread = new Array<number>(BINS).fill(0);
  for (let bin = 0; bin < BINS; bin++) {
    let level = bins[bin];
    for (const reach of [1, 2]) {
      const share = Math.pow(LEAK, reach);
      if (bin - reach >= 0) level = Math.max(level, bins[bin - reach] * share);
      if (bin + reach < BINS) level = Math.max(level, bins[bin + reach] * share);
    }
    spread[bin] = level;
  }
  return spread;
}

export function centerLow(bins: number[]): number[] {
  const middle = BINS / 2 - 1;
  const centered = new Array<number>(BINS).fill(0);
  for (let index = 0; index < BINS; index++) {
    if (index < middle) centered[index] = bins[(middle - index) * 2];
    else if (index === middle) centered[index] = bins[0];
    else centered[index] = bins[(index - middle) * 2 - 1];
  }
  return centered;
}
