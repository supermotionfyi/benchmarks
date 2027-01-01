import { Canvas, mount, Text, View, type ViewStyle } from "nsh";
import {
  Captions,
  Composition,
  captionPages,
  loadFontFile,
  useCurrentFrame,
  type CaptionMode,
  type CaptionWord,
  type CaptionWordState,
} from "supermotion";
import speech from "./assets/speech.json";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const DURATION_S = 8;

const BACKGROUND = "#0c1423";
const RULE = "#253248";
const TITLE_INK = "#f4f7fb";
const LABEL_INK = "#91a3b9";
const ACTIVE_INK = "#77e6cf";
const UPCOMING_INK = "#64748b";
const SPOKEN_INK = "#ffffff";

const DM_ASCENT = 0.992;
const DM_LINE = 1.302;
const TITLE_SIZE = 54;
const LABEL_SIZE = 26;

const CAPTION_SIZE = 58;
const LINE_HEIGHT = CAPTION_SIZE * 1.25;
const ROW_GAP = 8;
const LINE_BOX = LINE_HEIGHT - ROW_GAP;
const BASELINE = (LINE_BOX * DM_ASCENT) / DM_LINE;
const CUE_GAP = CAPTION_SIZE * 0.3;
const WORD_SPACE = 14.616;
const BOXED_GAP = 8;
const WORD_GAP = 20;
const INSET = 2;
const BOX_WIDTH = 820;
const BOX_HEIGHT = 240;
const BOTTOM_PADDING = INSET + (LINE_HEIGHT - CAPTION_SIZE) - (LINE_BOX - BASELINE);
const UNDERLINE_HEIGHT = 4;
const UNDERLINE_CENTER = 11.5;
const CIRCLE_PAD_X = 10;
const CIRCLE_PAD_Y = 5;
const CIRCLE_STROKE = 3;
const MAX_WORDS = 99;
const MAX_GAP_MS = 300;
const PHRASE_TICK_MS = 1;

const BOX_STYLE: ViewStyle = { paddingLeft: INSET, paddingRight: INSET, paddingBottom: BOTTOM_PADDING };
const PANEL_STYLE: ViewStyle = { position: "absolute", left: 0, top: 0, width: BOX_WIDTH, height: BOX_HEIGHT };

const PANELS: readonly { mode: CaptionMode; x: number; y: number }[] = [
  { mode: "highlight", x: 90, y: 230 },
  { mode: "karaoke", x: 1010, y: 230 },
  { mode: "reveal", x: 90, y: 660 },
  { mode: "word", x: 1010, y: 660 },
];

const TITLE = { text: "One transcript, four treatments", x: 90, y: 110 };
const LABELS = [
  { text: "HIGHLIGHT + TYPED WORD EFFECTS", x: 90, y: 210 },
  { text: "KARAOKE", x: 1010, y: 210 },
  { text: "REVEAL", x: 90, y: 640 },
  { text: "WORD", x: 1010, y: 640 },
];

type WordEffect = { effect: "underline" | "circle"; color: string };
type SourceWord = { text: string; start: number; end: number; space_before?: boolean; metadata?: WordEffect };
type SourceCue = { start: number; end: number; speaker?: string; text?: string; words?: SourceWord[] };

const CUES: readonly SourceCue[] = (speech as { cues: SourceCue[] }).cues;

const toMs = (seconds: number) => Math.round(seconds * 1000);

function timedCueWords(cue: SourceCue): CaptionWord[] {
  const cueEndMs = toMs(cue.end);
  return (cue.words ?? []).map((word, index, words) => {
    const startMs = toMs(word.start);
    const endMs = toMs(word.end);
    const outlived = index === words.length - 1 && endMs < cueEndMs;
    return {
      text: word.text,
      startMs,
      endMs: outlived ? cueEndMs : endMs,
      spaceBefore: word.space_before ?? true,
      metadata: outlived ? { ...word.metadata, spokenAtMs: endMs } : word.metadata,
    };
  });
}

function phraseCueWords(cue: SourceCue): CaptionWord[] {
  const words = (cue.text ?? "").split(/\s+/).filter(Boolean);
  const start = toMs(cue.start);
  const end = toMs(cue.end);
  return words.map((text, index) => ({
    text,
    startMs: start + index * PHRASE_TICK_MS,
    endMs: index === words.length - 1 ? end : start + (index + 1) * PHRASE_TICK_MS,
    speaker: cue.speaker,
    metadata: { phrase: true },
  }));
}

const TIMED_WORDS: CaptionWord[] = CUES.flatMap(timedCueWords);
const PHRASE_WORDS: CaptionWord[] = CUES.flatMap(phraseCueWords);
const PHRASE_PAGES = captionPages(PHRASE_WORDS, { maxWords: MAX_WORDS });
const phraseShowing = (ms: number) => PHRASE_PAGES.some((page) => page.startMs <= ms && ms < page.endMs);

function effectOf(word: CaptionWord): WordEffect | null {
  const metadata = word.metadata;
  if (metadata === undefined) return null;
  const { effect, color } = metadata;
  return (effect === "underline" || effect === "circle") && typeof color === "string" ? { effect, color } : null;
}

const flagged = (word: CaptionWord, flag: string) => word.metadata?.[flag] === true;
const spokenAtOf = (word: CaptionWord): number | null => {
  const value = word.metadata?.spokenAtMs;
  return typeof value === "number" ? value : null;
};

function WordDecoration({ effect }: { effect: WordEffect }) {
  if (effect.effect === "underline") {
    return (
      <View
        style={{
          position: "absolute",
          left: -UNDERLINE_HEIGHT / 2,
          right: -UNDERLINE_HEIGHT / 2,
          top: BASELINE + UNDERLINE_CENTER - UNDERLINE_HEIGHT / 2,
          height: UNDERLINE_HEIGHT,
          borderRadius: UNDERLINE_HEIGHT / 2,
          backgroundColor: effect.color,
        }}
      />
    );
  }
  const radiusY = LINE_HEIGHT / 2 + CIRCLE_PAD_Y;
  return (
    <Canvas
      style={{
        position: "absolute",
        left: -(CIRCLE_PAD_X + CIRCLE_STROKE / 2),
        right: -(CIRCLE_PAD_X + CIRCLE_STROKE / 2),
        top: BASELINE - CAPTION_SIZE - CIRCLE_PAD_Y - CIRCLE_STROKE / 2,
        height: 2 * (radiusY + CIRCLE_STROKE / 2),
      }}
      draw={(cx, canvas) => {
        cx.strokeStyle = effect.color;
        cx.lineWidth = CIRCLE_STROKE;
        cx.beginPath();
        cx.ellipse(
          canvas.width / 2,
          canvas.height / 2,
          canvas.width / 2 - CIRCLE_STROKE / 2,
          canvas.height / 2 - CIRCLE_STROKE / 2,
          0,
          0,
          Math.PI * 2,
        );
        cx.stroke();
      }}
    />
  );
}

function Token(props: { mode: CaptionMode; word: CaptionWord; state: CaptionWordState; family: () => string }) {
  const { mode, word, state } = props;
  const frame = useCurrentFrame();
  const now = () => (frame() * 1000) / FPS;
  const phrase = flagged(word, "phrase");
  const spokenAt = spokenAtOf(word);
  const effect = effectOf(word);
  const active = () => state.active() && (spokenAt === null || now() < spokenAt);
  const spoken = () => state.spoken() || (spokenAt !== null && now() >= spokenAt);
  const shown = () => mode === "word" ? active() && !phrase : true;
  const sweeping = () => mode === "karaoke" && active() && !phrase;
  const ink = (): ViewStyle => ({
    fontFamily: props.family() || "DM Sans",
    fontWeight: 500,
    fontSize: CAPTION_SIZE,
    lineHeight: LINE_BOX,
    color: sweeping()
      ? UPCOMING_INK
      : phrase || spoken()
        ? SPOKEN_INK
        : active()
          ? ACTIVE_INK
          : UPCOMING_INK,
  });
  const sweep = () =>
    (spokenAt === null ? state.progress() : Math.min(1, Math.max(0, (now() - word.startMs) / (spokenAt - word.startMs)))) * 100;
  const margin = (WORD_SPACE - (mode === "highlight" ? BOXED_GAP : WORD_GAP)) / 2;
  return (
    <View
      style={{
        marginHorizontal: margin,
        display: shown() ? "flex" : "none",
        opacity: mode === "reveal" && state.upcoming() ? 0 : 1,
      }}
    >
      <Text style={ink()}>{word.text}</Text>
      {() =>
        sweeping() ? (
          <Text
            style={{
              ...ink(),
              color: ACTIVE_INK,
              position: "absolute",
              left: 0,
              top: 0,
              maskImage: `linear-gradient(90deg, #000 ${sweep()}%, rgba(0, 0, 0, 0) ${sweep()}%)`,
            }}
          >
            {word.text}
          </Text>
        ) : null
      }
      {() =>
        mode === "highlight" && active() && effect ? <WordDecoration effect={effect} /> : null
      }
    </View>
  );
}

function Panel(props: { mode: CaptionMode; x: number; y: number; family: () => string }) {
  const frame = useCurrentFrame();
  const stacked = () => phraseShowing((frame() * 1000) / FPS);
  const token = (word: CaptionWord, state: CaptionWordState) => (
    <Token mode={props.mode} word={word} state={state} family={props.family} />
  );
  return (
    <View style={{ ...PANEL_STYLE, left: props.x, top: props.y }}>
      <View
        style={{
          ...PANEL_STYLE,
          translate: [0, stacked() ? -(LINE_HEIGHT + CUE_GAP) : 0],
        }}
      >
        <Captions
          words={TIMED_WORDS}
          mode={props.mode}
          maxWords={MAX_WORDS}
          maxGapMs={MAX_GAP_MS}
          placement="bottom"
          safeArea={false}
          style={BOX_STYLE}
          renderWord={token}
        />
      </View>
      <Captions
        words={PHRASE_WORDS}
        mode={props.mode}
        maxWords={MAX_WORDS}
        placement="bottom"
        safeArea={false}
        style={BOX_STYLE}
        renderWord={token}
      />
    </View>
  );
}

function Label(props: { text: string; x: number; y: number; size: number; color: string; family: () => string }) {
  return (
    <Text
      style={{
        position: "absolute",
        left: props.x,
        top: props.y - props.size * DM_ASCENT,
        fontFamily: props.family() || "DM Sans",
        fontWeight: 500,
        fontSize: props.size,
        lineHeight: props.size * DM_LINE,
        color: props.color,
      }}
    >
      {props.text}
    </Text>
  );
}

function CaptionsShowcase() {
  const dmSans = loadFontFile("assets/DMSans-Medium.ttf");
  return (
    <View style={{ width: WIDTH, height: HEIGHT, backgroundColor: BACKGROUND }}>
      <View style={{ position: "absolute", left: 959, top: 180, width: 2, height: 800, backgroundColor: RULE }} />
      <View style={{ position: "absolute", left: 70, top: 569, width: 1780, height: 2, backgroundColor: RULE }} />
      {PANELS.map((panel) => (
        <Panel key={panel.mode} mode={panel.mode} x={panel.x} y={panel.y} family={dmSans} />
      ))}
      <Label text={TITLE.text} x={TITLE.x} y={TITLE.y} size={TITLE_SIZE} color={TITLE_INK} family={dmSans} />
      {LABELS.map((label) => (
        <Label key={label.text} text={label.text} x={label.x} y={label.y} size={LABEL_SIZE} color={LABEL_INK} family={dmSans} />
      ))}
    </View>
  );
}

mount(() => (
  <Composition
    id="captions"
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={DURATION_S * FPS}
    background={BACKGROUND}
    component={CaptionsShowcase}
  />
));
