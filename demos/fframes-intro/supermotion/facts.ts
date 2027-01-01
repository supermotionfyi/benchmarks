export const RELEASE_LABEL = "v1.4.4";
export const LINES_OF_RUST = 89372;
export const FRAMES = 7650;
export const RENDER_SECONDS = 79.6;

export const BENCH_REMOTION_S = 121.1321;
export const BENCH_FFRAMES_S = 4.074223;
export const BENCH_FFRAMES_CPU_S = 69.74039;
export const BENCH_REMOTION_LABEL = "REMOTION 4.0";
export const BENCH_FFRAMES_LABEL = "FFRAMES · SKIA ON METAL";
export const BENCH_NOTE = "M5 MAX · REMOTION 4.0.529 · SERIAL · H.264 MP4 · MEDIANS";

export const PROMPT_TEXT = "make an intro video for fframes. make it stunning.";

export type CommitEntry = {
  readonly hash: string;
  readonly date: string;
  readonly message: string;
};

export const COMMITS: readonly CommitEntry[] = [
  { hash: "10cdfe6", date: "2026-12-14", message: "chore: Fix typos in README.md (#337)" },
];

function dayNumber(date: string): number {
  const parts = date.split("-").map((p) => Number.parseInt(p, 10) || 1);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"] as const;

function monthLabel(date: string): string {
  const m = Number.parseInt(date.slice(5, 7), 10) || 1;
  return `${MONTHS[Math.min(m - 1, 11)]} ${date.slice(0, 4)}`;
}

const firstDate = COMMITS[0]?.date ?? "2021-09-19";
const lastDate = COMMITS[COMMITS.length - 1]?.date ?? firstDate;

export const HISTORY = {
  count: COMMITS.length,
  days: dayNumber(lastDate) - dayNumber(firstDate),
  since: monthLabel(firstDate),
  until: monthLabel(lastDate),
} as const;

export const CARD_BEATS: readonly number[] = [175, 179, 183, 187, 191, 195];
