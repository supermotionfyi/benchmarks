import { mount, Text, View, type TextStyle } from "nsh";
import { AbsoluteFill, Composition, Easing, interpolate, Path, RuntimeShader, useCurrentFrame } from "supermotion";

import { BAR, BLEED } from "./bar";
import data from "./charts.json";

const FPS = 30;
const START = 0.3;
const GROW = 3;
const HOLD = 7.6;
const REWIND = 0.45;
const END = START + GROW + HOLD;
const FRAMES = Math.round((END + REWIND) * FPS);
const EASE_IN = 0.1;
const SPARKLE = 0.5;
const CALM_FRAMES = 3;
const INTER_ASCENT = 0.96875;

const SETTLE = START + GROW + 1.5;

type Look = (typeof data.themes)["light"];
type ChartData = (typeof data.charts)["time"];
type RowData = ChartData["groups"][number]["rows"][number];
type Label = { x: number; y: number; size: number; words: string; strong?: boolean; quiet?: boolean; fromRight?: boolean };
type Bar = { row: RowData; y: number; height: number; value: Label };

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

function layout(chart: ChartData, phone: boolean) {
  const width = phone ? 400 : 840;
  const pad = phone ? 18 : 28;
  const grouped = chart.groups.length > 1;
  const left = phone ? pad : pad + (grouped ? 128 : 212);
  const room = width - pad - left - (phone ? 0 : 122);
  const length = (row: RowData) => row.parts.reduce((sum, part) => sum + part.value, 0);
  const scale = room / Math.max(...chart.groups.flatMap((group) => group.rows.map(length)));
  const labels: Label[] = [];
  const bars: Bar[] = [];

  let y = pad + 20;
  labels.push({ x: pad, y, size: 21, words: chart.title, strong: true });
  for (const words of phone ? chart.about.phone : chart.about.desktop) {
    y += 21;
    labels.push({ x: pad, y, size: 14, words, quiet: true });
  }
  y += 18;
  for (const group of chart.groups) {
    if (group.name) {
      y += 18;
      labels.push({ x: pad, y, size: 15, words: group.name, strong: true });
      y += 8;
    }
    for (const row of group.rows) {
      const size = row.own ? 15 : 14;
      const ink = { strong: row.own, quiet: !row.own };
      if (phone) {
        const height = row.own ? (grouped ? 16 : 26) : 10;
        labels.push({ x: pad, y: y + 16, size, words: row.name, ...ink });
        if (row.note) labels.push({ x: pad + 104, y: y + 16, size: 12, words: row.note, quiet: true });
        bars.push({ row, y: y + 23, height, value: { x: pad, y: y + 16, size, words: row.value, fromRight: true, ...ink } });
        y += 23 + height + (grouped ? 8 : 12);
      } else {
        const height = row.own ? (grouped ? 22 : 40) : grouped ? 14 : 20;
        const step = height + (grouped ? 6 : 22);
        const middle = y + step / 2;
        labels.push({ x: pad, y: middle + (row.note ? -2 : 5), size, words: row.name, ...ink });
        if (row.note) labels.push({ x: pad, y: middle + 15, size: 12, words: row.note, quiet: true });
        const value = { x: left + length(row) * scale + 10, y: middle + 5, size: row.own && !grouped ? 18 : size, words: row.value, ...ink };
        bars.push({ row, y: middle - height / 2, height, value });
        y += step;
      }
    }
    y += 12;
  }
  return { width, height: Math.round(y + pad - 16), pad, left, room, scale, labels, bars };
}

function Words(props: { label: Label; look: Look; pad: number; opacity?: number; shift?: number }) {
  const { label, look } = props;
  const style: TextStyle = {
    fontFamily: "Inter",
    fontSize: label.size,
    fontWeight: label.strong ? 600 : 400,
    color: label.quiet ? look.soft : look.text,
  };
  return (
    <View
      style={{
        position: "absolute",
        left: label.fromRight ? 0 : label.x,
        right: label.fromRight ? label.x : undefined,
        top: label.y - label.size * INTER_ASCENT,
        alignItems: label.fromRight ? "flex-end" : "flex-start",
        opacity: props.opacity ?? 1,
        transform: `translateX(${props.shift ?? 0}px)`,
      }}
    >
      <Text style={style}>{label.words}</Text>
    </View>
  );
}

function hatching(width: number, height: number) {
  const lean = height * Math.tan((35 * Math.PI) / 180);
  const step = 6 / Math.cos((35 * Math.PI) / 180);
  let d = "";
  for (let x = -step; x < width + lean; x += step) {
    const from = Math.max(0, (x - width) / lean);
    const to = Math.min(1, x / lean);
    if (to > from) d += `M${x - lean * from} ${height * from}L${x - lean * to} ${height * to}`;
  }
  return d;
}

function Chart(props: { chart: ChartData; look: Look; phone: boolean; paper: boolean; settles: boolean; flat: boolean }) {
  const frame = useCurrentFrame();
  const { look } = props;
  const plan = layout(props.chart, props.phone);
  const time = () => frame() / FPS;

  const front = () => {
    const run = Math.min(1, Math.max(0, (time() - START) / GROW));
    const gone = run < EASE_IN ? (run * run) / (2 * EASE_IN) : run - EASE_IN / 2;
    const back = interpolate(time(), [END, END + REWIND], [1, 0], { easing: Easing.inOut(Easing.quad), ...clamp });
    return (gone / (1 - EASE_IN / 2)) * plan.room * back;
  };
  const arrival = (length: number) => {
    const gone = (length / plan.room) * (1 - EASE_IN / 2);
    return START + GROW * (gone < EASE_IN / 2 ? Math.sqrt(2 * EASE_IN * gone) : gone + EASE_IN / 2);
  };

  return (
    <AbsoluteFill>
      <View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: plan.width,
          height: plan.height,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: look.line,
          backgroundColor: look.surface,
        }}
      />
      {plan.labels.map((label) => (
        <Words label={label} look={look} pad={plan.pad} />
      ))}
      {plan.bars.map((bar, index) => {
        const { parts, own } = bar.row;
        const ends = parts.map((_, at) => parts.slice(0, at + 1).reduce((sum, part) => sum + part.value, 0) * plan.scale);
        const full = ends[ends.length - 1]!;
        const hit = arrival(full);
        const shown = () =>
          interpolate(time(), [hit - 0.03, hit + 0.17], [0, 1], clamp) * interpolate(time(), [END, END + 0.12], [1, 0], clamp);
        return (
          <>
            <View
              style={{ position: "absolute", left: plan.left - 1, top: bar.y, width: 1, height: bar.height, backgroundColor: look.line }}
            />
            {parts.map((part, at) => {
              const from = at ? ends[at - 1]! : 0;
              const size = ends[at]! - from;
              const width = () => Math.min(size, Math.max(0, front() - from));
              const last = at === parts.length - 1;
              if (own && part.kind === "bar") {
                const ownHit = arrival(size);
                const calm = Math.ceil((ownHit + SPARKLE) * FPS);
                const beat = () => (frame() < calm ? frame() : calm + Math.floor((frame() - calm) / CALM_FRAMES) * CALM_FRAMES) / FPS;
                const flow = () => {
                  const rest = Math.max(0, Math.min(beat(), SETTLE) - SETTLE + 1);
                  return props.settles ? Math.min(beat(), SETTLE) - (rest * rest) / 2 : beat();
                };
                return (
                  <View style={{ position: "absolute", left: plan.left + from - BLEED, top: bar.y - BLEED }}>
                    <RuntimeShader
                      source={BAR}
                      width={Math.ceil(size) + BLEED * 2}
                      height={bar.height + BLEED * 2}
                      uniforms={{
                        uBar: [width(), bar.height],
                        uFull: size,
                        uTime: beat(),
                        uFlow: 34 * flow() + 90 * Math.min(time(), ownHit),
                        uHeat: interpolate(beat(), [START, ownHit, ownHit + SPARKLE], [1, 1, 0.15], clamp),
                        uFlare: beat() < ownHit || beat() > ownHit + 1 ? 0 : Math.exp(-(beat() - ownHit) / 0.2),
                        uHit: ownHit,
                        uSeed: (index * 0.618 + 0.21) % 1,
                        uPaper: props.paper ? 1 : 0,
                        uStart: START,
                        uFlat: props.flat ? 1 : 0,
                      }}
                    />
                  </View>
                );
              }
              const round = last ? Math.min(4, bar.height / 4, size / 3) : 0;
              return (
                <View
                  style={{
                    position: "absolute",
                    left: plan.left + from,
                    top: bar.y,
                    width: width(),
                    height: bar.height,
                    overflow: "hidden",
                    borderTopRightRadius: round,
                    borderBottomRightRadius: round,
                    backgroundColor: part.kind === "hatch" ? "transparent" : part.kind === "dark" ? look.dark : look.grey,
                  }}
                >
                  {part.kind === "hatch" && (
                    <>
                      <Path d={hatching(size, bar.height)} stroke={look.edge} strokeWidth={1.4} cap="butt" />
                      <View
                        style={{
                          position: "absolute",
                          left: 0,
                          top: 0,
                          width: width(),
                          height: bar.height,
                          borderWidth: 1,
                          borderColor: look.edge,
                          borderTopRightRadius: round,
                          borderBottomRightRadius: round,
                        }}
                      />
                    </>
                  )}
                </View>
              );
            })}
            {ends.slice(0, -1).map((end) => (
              <View
                style={{
                  position: "absolute",
                  left: plan.left + end - 0.75,
                  top: bar.y,
                  width: 1.5,
                  height: bar.height,
                  backgroundColor: look.surface,
                  opacity: front() > end ? 1 : 0,
                }}
              />
            ))}
            <Words label={bar.value} look={look} pad={plan.pad} opacity={shown()} shift={(shown() - 1) * 6} />
          </>
        );
      })}
    </AbsoluteFill>
  );
}

mount(() => (
  <>
    {Object.entries(data.charts).flatMap(([name, chart]) =>
      Object.entries(data.themes).flatMap(([theme, look]) =>
        [false, true].map((phone) => {
          const { width, height } = layout(chart as ChartData, phone);
          return (
            <Composition
              id={`${name}-${theme}${phone ? "-phone" : ""}`}
              width={width}
              height={height}
              fps={FPS}
              durationInFrames={FRAMES}
              background="transparent"
              defaultProps={{ flat: false }}
              component={(props: { flat: boolean }) => (
                <Chart chart={chart as ChartData} look={look} phone={phone} paper={theme === "light"} settles={name === "scenes"} flat={props.flat} />
              )}
            />
          );
        }),
      ),
    )}
  </>
));
